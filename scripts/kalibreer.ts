/*
 * Maakt de synthetische populatie en herweegt die naar de kalibratiedoelen.
 *
 * Invoer:  data/parameters/<jaar>.yaml, data/kalibratie/<jaar>.yaml, data/populatie/spec-<jaar>.yaml
 * Uitvoer: data/populatie/<jaar>.json en docs/kalibratie-<jaar>.md (rapport: model tegen doel per marge)
 *
 * Gebruik: npm run kalibreer [-- jaar]          (zonder jaar: het nieuwste jaar met kalibratiedoelen)
 *         npm run kalibreer -- --controle       (CI: controleert voor elk jaar of data/populatie/<jaar>.json actueel is)
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  MODEL_VERSIE,
  berekenHuishouden,
  gewogenMediaan,
  leesYaml,
  maakBasis,
  type PopulatieHuishouden,
  type Resultaat,
} from "@box1lab/engine";
import { DATA_MAP, kalibratieJaren, laadKalibratie, laadParameters } from "@box1lab/engine/node";
import { TYPES, genereerPopulatie } from "./populatie/genereer.ts";
import { herweeg, type Afwijking, type Restrictie } from "./populatie/herweeg.ts";
import { kenPensioenpremieToe, leeftijdsgroep, pensioenCijfers, tienGroepen } from "./populatie/pensioen.ts";
import { valideerSpec } from "./populatie/spec.ts";
import { kenVermogenToe } from "./populatie/vermogen.ts";

const argumenten = process.argv.slice(2);
const controleModus = argumenten.includes("--controle");
const gegevenJaar = argumenten.find((a) => /^\d{4}$/.test(a));
// De controle zonder jaar (CI) loopt alle jaren met kalibratiedoelen langs: een verkiezing kan de bevolking van
// een eerder jaar gebruiken (D-122).
if (controleModus && !gegevenJaar) {
  for (const j of kalibratieJaren()) {
    const r = spawnSync(
      process.execPath,
      [...process.execArgv, fileURLToPath(import.meta.url), "--controle", String(j)],
      {
        stdio: "inherit",
      },
    );
    if (r.status !== 0) process.exit(r.status ?? 1);
  }
  process.exit(0);
}
// Zonder jaar: het nieuwste jaar met kalibratiedoelen.
const jaar = Number(gegevenJaar ?? kalibratieJaren().at(-1));
const params = laadParameters(jaar);
const kal = laadKalibratie(jaar);
const specPad = `populatie/spec-${jaar}.yaml`;
const spec = valideerSpec(
  leesYaml(readFileSync(join(DATA_MAP, specPad), "utf8"), specPad),
  `data/${specPad}`,
);

// 1. Genereren en doorrekenen onder het huidige beleid.
const pop = genereerPopulatie(spec, kal, params);
// Eerst zonder pensioenpremie; die komt na een eerste herweging (stap 3).
let res: Resultaat[] = pop.map((h) => berekenHuishouden(h, params));
const start = pop.map((h) => h.gewicht);
const indicator = (f: (h: PopulatieHuishouden, r: Resultaat) => boolean) =>
  pop.map((h, i) => (f(h, res[i]!) ? 1 : 0));

// 2. Restricties.
const cbsPerType = Object.fromEntries(
  TYPES.map((t) => [t, kal.huishoudens.leeftijdsgroepen.reduce((s, g) => s + g[t], 0)]),
) as Record<(typeof TYPES)[number], number>;
const totaal = Object.values(cbsPerType).reduce((a, b) => a + b, 0);
const LEEFTIJDSGROEPEN = [
  { naam: "referentiepersoon jonger dan 35", van: 0, tot: 35 },
  { naam: "referentiepersoon 35–54", van: 35, tot: 55 },
  { naam: "referentiepersoon 55–64", van: 55, tot: 65 },
];
const cbsLeeftijd = (van: number, tot: number) =>
  kal.huishoudens.leeftijdsgroepen
    .filter((g) => g.van >= van && g.tot <= tot)
    .reduce((s, g) => s + TYPES.reduce((t, ty) => t + g[ty], 0), 0);
const woningTotaal = kal.woningen.koop + kal.woningen.corporatie + kal.woningen.particulier;
const t = kal.toeslagen;
/** Groei van de inkomens van een CBS-jaar naar het modeljaar (D-122). */
const indexatie = (vanafJaar: number): number => {
  const f = kal.indexatie.factoren.find((x) => x.vanafJaar === vanafJaar);
  if (!f)
    throw new Error(`data/kalibratie/${jaar}.yaml: indexatie.factoren mist een factor vanaf ${vanafJaar}.`);
  return f.factor;
};
const grenzen = kal.inkomen.besteedbaarPercentielen.map((g) => g * indexatie(kal.inkomen.jaar));

// CBS telt in het besteedbaar inkomen ook het voordeel van wonen in een eigen woning (huurwaarde) mee, minus de
// betaalde hypotheekrente, en trekt de premie voor de basisverzekering af. Het model trekt die premie niet af (D-093).
// Om de decielgrenzen te kunnen vergelijken, rekent de kalibratie met het CBS-begrip.
// De huurwaarde is evenredig aan de WOZ-waarde; het totaal komt van CBS (geïndexeerd naar ${jaar}).
const ib = kal.inkomensbestanddelen;
const huurwaardeDoel = ib.inkomenEigenWoningMln * 1e6 * indexatie(ib.jaar);
const huurwaardeFactor = huurwaardeDoel / pop.reduce((s, x, i) => s + start[i]! * x.woz, 0);
const huurwaarde = pop.map((x) => huurwaardeFactor * x.woz);
const besteedbaarCbs = (r: Resultaat, i: number) =>
  r.besteedbaar - r.zorgpremie - pop[i]!.hypotheekrente + huurwaarde[i]!;

// Topinkomens (D-068): persoonlijk bruto inkomen zoals CBS het telt, in euro's van het CBS-jaar. Bij werknemers tellen
// de premies van de werkgever mee (werknemersverzekeringen en Zvw tot het maximum premie-inkomen, en pensioen).
const top = kal.topinkomens;
if (top.jaar !== kal.inkomen.jaar) throw new Error("topinkomens en inkomen moeten hetzelfde CBS-jaar hebben");
const cbsPersoonsinkomens = (x: PopulatieHuishouden): number[] =>
  x.leden.map((l) => {
    const loon = l.inkomen / indexatie(top.jaar);
    if (l.soort !== "werk" || l.ondernemer) return loon;
    const w = top.werkgeverslasten;
    const premie = typeof l.pensioenpremie === "number" ? l.pensioenpremie / indexatie(top.jaar) : 0;
    return (
      loon +
      (w.socialePremies / 100) * Math.min(loon, w.maximumPremieInkomen) +
      w.pensioenWerkgeverPerWerknemer * premie
    );
  });
const inKlasse = (v: number, k: (typeof top.klassen)[number]) =>
  v >= k.vanaf && (k.tot === null || v < k.tot);
const euroKort = (x: number) => `€ ${Math.round(x).toLocaleString("nl-NL")}`;
const klasseNaam = (k: (typeof top.klassen)[number]) =>
  k.tot === null ? `${euroKort(k.vanaf)} of meer` : `${euroKort(k.vanaf)}–${euroKort(k.tot).slice(2)}`;

const maakRestricties = (): Restrictie[] => [
  ...TYPES.map((ty) => ({
    naam: `huishoudens: ${ty}`,
    waarden: indicator((h) => h.type === ty),
    doel: cbsPerType[ty],
  })),
  ...LEEFTIJDSGROEPEN.map((g) => ({
    naam: `huishoudens: ${g.naam}`,
    waarden: indicator((h) => h.leeftijd >= g.van && h.leeftijd < g.tot),
    doel: cbsLeeftijd(g.van, g.tot),
  })),
  {
    naam: "woning: koop",
    waarden: indicator((h) => h.woonvorm === "koop"),
    doel: (totaal * kal.woningen.koop) / woningTotaal,
  },
  {
    naam: "woning: corporatie",
    waarden: indicator((h) => h.woonvorm === "corporatie"),
    doel: (totaal * kal.woningen.corporatie) / woningTotaal,
  },
  // Dienst Toeslagen telt ontvangers van zorgtoeslag per persoon of partnerpaar, inclusief inwonende
  // meerderjarige kinderen met een eigen zorgtoeslag.
  {
    naam: "ontvangers zorgtoeslag",
    waarden: res.map((r) => r.zorgtoeslagOntvangers),
    doel: t.zorgtoeslag.ontvangers,
  },
  {
    naam: "ontvangers huurtoeslag",
    waarden: indicator((_, r) => r.huurtoeslag > 0),
    doel: t.huurtoeslag.ontvangers,
  },
  {
    naam: "ontvangers kindgebonden budget",
    waarden: indicator((_, r) => r.kgb > 0),
    doel: t.kindgebondenBudget.ontvangers,
  },
  {
    naam: "ontvangers kinderopvangtoeslag",
    waarden: indicator((_, r) => r.kot > 0),
    doel: t.kinderopvangtoeslag.ontvangers,
  },
  {
    naam: "uitgaven zorgtoeslag",
    waarden: res.map((r) => r.zorgtoeslag),
    doel: t.zorgtoeslag.bedragMld * 1e9,
  },
  {
    naam: "uitgaven huurtoeslag",
    waarden: res.map((r) => r.huurtoeslag),
    doel: t.huurtoeslag.bedragMld * 1e9,
  },
  {
    naam: "uitgaven kindgebonden budget",
    waarden: res.map((r) => r.kgb),
    doel: t.kindgebondenBudget.bedragMld * 1e9,
  },
  {
    naam: "uitgaven kinderopvangtoeslag",
    waarden: res.map((r) => r.kot),
    doel: t.kinderopvangtoeslag.bedragMld * 1e9,
  },
  {
    naam: "betaalde hypotheekrente",
    waarden: pop.map((x) => x.hypotheekrente),
    doel: ib.betaaldeHypotheekrenteMln * 1e6,
  },
  { naam: "huurwaarde eigen woning", waarden: huurwaarde, doel: huurwaardeDoel },
  // CBS telt huishoudens met inkomen uit een eigen onderneming (jaar van de inkomensbestanddelen, niet geïndexeerd).
  {
    naam: "huishoudens met zelfstandig ondernemer",
    waarden: indicator((x) => x.leden.some((l) => !!l.ondernemer)),
    doel: ib.huishoudensMetZelfstandigOndernemer,
  },
  // En hun totale winst (D-068): anders tellen de hoge winsten in de staart van de topinkomens te zwaar.
  {
    naam: "winst van zelfstandig ondernemers",
    waarden: pop.map((x) => x.leden.reduce((s, l) => s + (l.ondernemer ? l.inkomen : 0), 0)),
    doel: ib.inkomenZelfstandigOndernemerMln * 1e6 * indexatie(ib.jaar),
  },
  // Het vermogen in box 3 (D-073): na het toekennen schuiven de gewichten nog, en de grote vermogens tellen zwaar.
  ...(pop.some((x) => x.box3)
    ? [
        {
          naam: "vermogen: banktegoeden",
          waarden: pop.map((x) => x.box3?.bank ?? 0),
          doel: kal.vermogen.totaal.bank[1] * 1e9,
        },
        {
          naam: "vermogen: overige bezittingen",
          waarden: pop.map((x) => x.box3?.overig ?? 0),
          doel:
            (kal.vermogen.totaal.effecten[1] +
              kal.vermogen.totaal.onroerendGoed[1] +
              kal.vermogen.totaal.overig[1]) *
            1e9,
        },
      ]
    : []),
  ...grenzen.map((g, k) => ({
    naam: `besteedbaar inkomen onder P${(k + 1) * 10} (€ ${Math.round(g).toLocaleString("nl-NL")})`,
    waarden: res.map((r, i) => (besteedbaarCbs(r, i) <= g ? 1 : 0)),
    doel: ((k + 1) / 10) * totaal,
  })),
  ...top.klassen.map((k) => ({
    naam: `personen met inkomen ${klasseNaam(k)} (CBS ${top.jaar})`,
    waarden: pop.map((x) => cbsPersoonsinkomens(x).filter((v) => inKlasse(v, k)).length),
    doel: k.personen,
  })),
  // Het totale inkomen in de hoogste klasse: zo klopt ook hoe hoog de topinkomens zijn, niet alleen hoeveel.
  ...top.klassen
    .filter((k) => k.tot === null)
    .map((k) => ({
      naam: `inkomen van personen met ${klasseNaam(k)} (CBS ${top.jaar})`,
      waarden: pop.map((x) =>
        cbsPersoonsinkomens(x)
          .filter((v) => inKlasse(v, k))
          .reduce((a, b) => a + b, 0),
      ),
      doel: k.personen * k.gemiddeld,
    })),
];

// 3. Herwegen, in twee rondes. De pensioenpremie en het vermogen hangen per 10%-groep gestandaardiseerd inkomen af
//    van CBS, en die groep hangt af van de gewichten. Dus: eerst herwegen zonder premie en vermogen, dan die
//    toekennen, dan opnieuw.
const gestandaardiseerd = () => res.map((r, i) => besteedbaarCbs(r, i) / r.equivalentie);
const herwegingOpties = { ...spec.herweging, tolerantie: 1e-4 };
let gewichtenNu = herweeg(start, maakRestricties(), herwegingOpties).gewichten;
for (let ronde = 0; ronde < 3; ronde++) {
  kenPensioenpremieToe(pop, gestandaardiseerd(), gewichtenNu, kal, spec.zaad + 1);
  kenVermogenToe(pop, gestandaardiseerd(), gewichtenNu, kal, params, spec.zaad + 2);
  res = pop.map((x) => berekenHuishouden(x, params));
  if (ronde < 2) gewichtenNu = herweeg(start, maakRestricties(), herwegingOpties).gewichten;
}
// Het vermogen nog één keer toekennen met de gewichten na herwegen, zodat de totalen met CBS kloppen.
kenVermogenToe(
  pop,
  gestandaardiseerd(),
  herweeg(start, maakRestricties(), herwegingOpties).gewichten,
  kal,
  params,
  spec.zaad + 2,
);
res = pop.map((x) => berekenHuishouden(x, params));
const restricties = maakRestricties();
const voor: Afwijking[] = restricties.map((r) => {
  const uitkomst = start.reduce((s, w, i) => s + w * r.waarden[i]!, 0);
  return { naam: r.naam, doel: r.doel, uitkomst, relatief: (uitkomst - r.doel) / r.doel };
});
const h = herweeg(start, restricties, herwegingOpties);
const herwogen: PopulatieHuishouden[] = pop.map((x, i) => ({ ...x, gewicht: h.gewichten[i]! }));

// 4. Controles na herweging.
const basis = maakBasis(params, herwogen, kal);
const besteedbaar = basis.resultaten.map(besteedbaarCbs);
const gewichten = herwogen.map((x) => x.gewicht);
const percentiel = (p: number) => {
  const idx = besteedbaar.map((_, i) => i).sort((a, b) => besteedbaar[a]! - besteedbaar[b]!);
  const T = gewichten.reduce((a, b) => a + b, 0);
  let c = 0;
  for (const i of idx) {
    c += gewichten[i]!;
    if (c >= p * T) return besteedbaar[i]!;
  }
  return NaN;
};
const decielen = grenzen.map((doel, k) => {
  const model = percentiel((k + 1) / 10);
  return { k: (k + 1) * 10, doel, model, relatief: (model - doel) / doel };
});
const factoren = herwogen.map((x, i) => x.gewicht / start[i]!);
const sorteer = [...factoren].sort((a, b) => a - b);

// 5. Wegschrijven.
const rond = (x: number) => Math.round(x * 100) / 100;
const uitvoer = {
  jaar,
  toelichting: `Gegenereerd door \`npm run kalibreer\` (model ${MODEL_VERSIE}). Niet met de hand bewerken.`,
  huishoudens: herwogen.map((x) => ({
    ...x,
    gewicht: rond(x.gewicht),
    leden: x.leden.map((l) => ({
      ...l,
      inkomen: rond(l.inkomen),
      uitkering: rond(l.uitkering),
      ...(typeof l.pensioenpremie === "number" ? { pensioenpremie: rond(l.pensioenpremie) } : {}),
    })),
    huurPerMaand: rond(x.huurPerMaand),
    hypotheekrente: rond(x.hypotheekrente),
    woz: Math.round(x.woz),
    kinderopvang: x.kinderopvang.map((o) => ({ ...o, uurprijs: rond(o.uurprijs) })),
    vermogen: Math.round(x.vermogen),
    ...(x.box3
      ? {
          box3: {
            bank: Math.round(x.box3.bank),
            overig: Math.round(x.box3.overig),
            schulden: Math.round(x.box3.schulden),
          },
        }
      : {}),
    ...(x.kindInkomens ? { kindInkomens: x.kindInkomens.map(rond) } : {}),
  })),
};
const populatiePad = join(DATA_MAP, `populatie/${jaar}.json`);

if (controleModus) {
  // Vergelijk met het opgeslagen bestand. Kleine verschillen (afronding op centen) zijn toegestaan.
  const opgeslagen = JSON.parse(readFileSync(populatiePad, "utf8")) as typeof uitvoer;
  const gelijk = (a: unknown, b: unknown): boolean => {
    if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) <= 0.011 + 1e-6 * Math.abs(b);
    if (Array.isArray(a) && Array.isArray(b))
      return a.length === b.length && a.every((x, i) => gelijk(x, b[i]));
    if (a && b && typeof a === "object" && typeof b === "object") {
      const ka = Object.keys(a).sort();
      const kb = Object.keys(b).sort();
      return (
        gelijk(ka, kb) &&
        ka.every((k) => gelijk((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
      );
    }
    return a === b;
  };
  if (!gelijk(uitvoer.huishoudens, opgeslagen.huishoudens)) {
    console.error(
      `data/populatie/${jaar}.json is niet actueel: parameters, kalibratiedoelen of spec zijn veranderd. ` +
        "Draai `npm run kalibreer` en commit het resultaat (en docs/kalibratie-" +
        jaar +
        ".md).",
    );
    process.exit(1);
  }
  console.log(`data/populatie/${jaar}.json is actueel.`);
  process.exit(0);
}
writeFileSync(populatiePad, JSON.stringify(uitvoer) + "\n");

const nl = (x: number, d = 0) =>
  x.toLocaleString("nl-NL", { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (x: number) => `${x >= 0 ? "+" : "−"}${nl(Math.abs(x * 100), 1)}%`;
const rij = (a: Afwijking, v: Afwijking) => {
  const bedrag = /uitgaven|hypotheekrente|huurwaarde|inkomen van personen|winst|vermogen:/.test(a.naam);
  const f = (x: number) => (bedrag ? `€ ${nl(x / 1e9, 2)} mld` : nl(x));
  return `| ${a.naam} | ${f(a.doel)} | ${f(v.uitkomst)} (${pct(v.relatief)}) | ${f(a.uitkomst)} (${pct(a.relatief)}) |`;
};
const bt = basis.totalen;
const controle = kal.controle.loonEnInkomensheffingMld - kal.controle.box3Mld;
const cbsBelasting =
  ((ib.belastingOpInkomenMln + ib.premiesVolksverzekeringenMln) / 1e3) * indexatie(ib.jaar);
const gewogenSom = (f: (x: PopulatieHuishouden, i: number) => number) =>
  herwogen.reduce((s, x, i) => s + x.gewicht * f(x, i), 0) / 1e9;
const modelPensioenpremie = gewogenSom((_, i) => basis.resultaten[i]!.pensioenpremie);
const modelWinst = gewogenSom((x) => x.leden.reduce((s, l) => s + (l.ondernemer ? l.inkomen : 0), 0));
const cbsPensioenpremie = (ib.pensioenpremieWerknemerMln / 1e3) * indexatie(ib.jaar);
const groepNa = tienGroepen(
  basis.resultaten.map((r, i) => besteedbaarCbs(r, i) / r.equivalentie),
  herwogen.map((x) => x.gewicht),
);
const pp = kal.pensioenpremie;
const pensioenRijen = pp.perDeciel.map((c, d) => {
  const m = pensioenCijfers(herwogen, basis.resultaten, (i) => groepNa[i] === d);
  return `| ${d + 1} | ${nl((c.huishoudensMetPremie / c.huishoudensMetLoon) * 100, 0)}% | ${nl(m.aandeel, 0)}% | ${nl((c.premieMln / c.loonMln) * 100, 2)}% | ${nl(m.vanLoon, 2)}% |`;
});
const pensioenLeeftijd = pp.perLeeftijd
  .map((c, g) => {
    const m = pensioenCijfers(
      herwogen,
      basis.resultaten,
      (i) => leeftijdsgroep(herwogen[i]!.leeftijd, kal) === g,
    );
    const van = g === 0 ? 0 : pp.perLeeftijd[g - 1]!.totLeeftijd;
    const naam =
      c.totLeeftijd === null
        ? `${van} jaar of ouder`
        : g === 0
          ? `jonger dan ${c.totLeeftijd}`
          : `${van} tot ${c.totLeeftijd} jaar`;
    return `${naam}: model ${nl(m.aandeel, 0)}%, CBS ${nl((c.huishoudensMetPremie / c.huishoudensMetLoon) * 100, 0)}%`;
  })
  .join("; ");
const cbsWinst = (ib.inkomenZelfstandigOndernemerMln / 1e3) * indexatie(ib.jaar);
const topRijen = top.klassen.map((k) => {
  let n = 0;
  let som = 0;
  herwogen.forEach((x) => {
    for (const v of cbsPersoonsinkomens(x))
      if (inKlasse(v, k)) {
        n += x.gewicht;
        som += x.gewicht * v;
      }
  });
  return `| ${klasseNaam(k)} | ${nl(k.personen)} | ${nl(n)} (${pct(n / k.personen - 1)}) | ${euroKort(k.gemiddeld)} | ${euroKort(som / n)} (${pct(som / n / k.gemiddeld - 1)}) |`;
});
const hoogste = Math.max(...herwogen.flatMap((x) => x.leden.map((l) => l.inkomen)));
const vk = kal.vermogen;
const vermogenSom = (f: (b: NonNullable<PopulatieHuishouden["box3"]>) => number) =>
  gewogenSom((x) => (x.box3 ? f(x.box3) : 0));
const cbsVermogen = (
  ...delen: ("bank" | "effecten" | "onroerendGoed" | "overig" | "studieschuld" | "schulden")[]
) => delen.reduce((s, d) => s + vk.totaal[d][1], 0);
const vermogenRijen = [
  { naam: "Banktegoeden", model: vermogenSom((b) => b.bank), cbs: cbsVermogen("bank") },
  {
    naam: "Overige bezittingen (effecten, onroerend goed, overig)",
    model: vermogenSom((b) => b.overig),
    cbs: cbsVermogen("effecten", "onroerendGoed", "overig"),
  },
  {
    naam: "Schulden (studieschuld en overig)",
    model: vermogenSom((b) => b.schulden),
    cbs: cbsVermogen("studieschuld", "schulden"),
  },
].map((r) => `| ${r.naam} | € ${nl(r.cbs, 1)} mld | € ${nl(r.model, 1)} mld (${pct(r.model / r.cbs - 1)}) |`);
const box3Betalers = herwogen.reduce((s, x, i) => s + (basis.resultaten[i]!.box3 > 0 ? x.gewicht : 0), 0);
const rapport = `# Kalibratierapport ${jaar}

Gegenereerd door \`npm run kalibreer\` op ${new Date().toISOString().slice(0, 10)} (model ${MODEL_VERSIE}). Niet met de hand bewerken.

## Samenvatting

- ${nl(pop.length)} synthetische huishoudens, samen ${nl(totaal)} echte huishoudens (${nl(bt.personen / 1e6, 2)} mln personen).
- Herweging ${h.geconvergeerd ? "**geconvergeerd**" : "**niet volledig geconvergeerd**"} na ${h.iteraties} iteraties. Grootste afwijking na herweging: ${pct(Math.max(...h.afwijkingen.map((a) => Math.abs(a.relatief))))}.
- Gewichtsfactoren (nieuw ÷ start): mediaan ${nl(sorteer[Math.floor(sorteer.length / 2)]!, 2)}, 5% laagste onder ${nl(sorteer[Math.floor(sorteer.length * 0.05)]!, 2)}, 5% hoogste boven ${nl(sorteer[Math.floor(sorteer.length * 0.95)]!, 2)} (grenzen ${spec.herweging.minimaleFactor}–${spec.herweging.maximaleFactor}).

## Marges: doel, vóór en na herweging

| Marge | Doel | Vóór | Na |
|---|---|---|---|
${restricties.map((_, j) => rij(h.afwijkingen[j]!, voor[j]!)).join("\n")}

## Schaalfactoren per post

De effecten van scenario's worden per post omgerekend naar de begrote totalen. Na herweging horen deze factoren dicht bij 1 te liggen (eis: tussen 0,9 en 1,1).

| Post | Model | Doel | Schaalfactor |
|---|---|---|---|
| Zorgtoeslag | € ${nl(bt.zorgtoeslag, 2)} mld | € ${nl(t.zorgtoeslag.bedragMld, 2)} mld | ${nl(basis.schaal.zorgtoeslag, 3)} |
| Huurtoeslag | € ${nl(bt.huurtoeslag, 2)} mld | € ${nl(t.huurtoeslag.bedragMld, 2)} mld | ${nl(basis.schaal.huurtoeslag, 3)} |
| Kindgebonden budget | € ${nl(bt.kgb, 2)} mld | € ${nl(t.kindgebondenBudget.bedragMld, 2)} mld | ${nl(basis.schaal.kgb, 3)} |
| Kinderopvangtoeslag | € ${nl(bt.kot, 2)} mld | € ${nl(t.kinderopvangtoeslag.bedragMld, 2)} mld | ${nl(basis.schaal.kot, 3)} |
| Belasting box 1 | € ${nl(bt.belasting, 1)} mld | geen (zie controle) | 1 |

## Decielgrenzen besteedbaar huishoudinkomen

CBS ${kal.inkomen.jaar}, geïndexeerd naar ${jaar} met factor ${nl(indexatie(kal.inkomen.jaar), 4)} (eis: binnen 5%).

| Percentiel | CBS (geïndexeerd) | Model | Verschil |
|---|---|---|---|
${decielen.map((d) => `| P${d.k} | € ${nl(d.doel)} | € ${nl(d.model)} | ${pct(d.relatief)} |`).join("\n")}

## Controle: belastingopbrengst

Het model rekent € ${nl(bt.belasting, 1)} mld box 1-belasting (inclusief premies volksverzekeringen, na de eigen woning) en € ${nl(bt.zvw, 1)} mld Zvw-bijdrage die AOW'ers en zelfstandigen zelf betalen.

- Volgens CBS betaalden huishoudens in ${ib.jaar} € ${nl((ib.belastingOpInkomenMln + ib.premiesVolksverzekeringenMln) / 1e3, 1)} mld belasting op inkomen en premies volksverzekeringen (alle boxen, inclusief ondernemers); geïndexeerd naar ${jaar} is dat € ${nl(cbsBelasting, 1)} mld. Het model komt uit op ${nl((bt.belasting / cbsBelasting) * 100, 0)}% daarvan.
- De loon- en inkomensheffing in de Miljoenennota ${jaar} is € ${nl(kal.controle.loonEnInkomensheffingMld, 1)} mld, waarvan € ${nl(kal.controle.box3Mld, 1)} mld box 3; de rest (€ ${nl(controle, 1)} mld) is box 1 en box 2. Het model komt uit op ${nl((bt.belasting / controle) * 100, 0)}% daarvan.

Deze vergelijking gaat over box 1; box 3 staat hieronder apart. Box 2 zit niet in het model, en ook niet de aftrekposten die het model niet per huishouden berekent (zie "overige aftrekposten" in het parameterbestand). De modelopbrengst hoort daarom iets lager uit te komen dan de CBS-opbrengst.

## Controle: pensioenpremie en winst

- Werknemersdeel pensioenpremie: model € ${nl(modelPensioenpremie, 1)} mld; CBS ${ib.jaar} € ${nl(ib.pensioenpremieWerknemerMln / 1e3, 1)} mld, geïndexeerd € ${nl(cbsPensioenpremie, 1)} mld (${pct(modelPensioenpremie / cbsPensioenpremie - 1)}).
- Werknemershuishoudens met pensioenpremie, naar leeftijd hoofdkostwinner: ${pensioenLeeftijd}.
- Winst van zelfstandig ondernemers: model € ${nl(modelWinst, 1)} mld; CBS ${ib.jaar} € ${nl(ib.inkomenZelfstandigOndernemerMln / 1e3, 1)} mld, geïndexeerd € ${nl(cbsWinst, 1)} mld (${pct(modelWinst / cbsWinst - 1)}).

### Pensioenpremie per 10%-groep gestandaardiseerd inkomen

Het aandeel werknemershuishoudens dat pensioenpremie betaalt, klopt met CBS per 10%-groep en per leeftijdsgroep van de hoofdkostwinner; de premie is per groep zo hoog dat premie ÷ loon klopt met CBS (${pp.jaar}). Door het herwegen schuiven huishoudens een beetje tussen groepen; daarom wijkt het model iets af.

| Groep | Met premie: CBS | Model | Premie ÷ loon: CBS | Model |
|---|---|---|---|---|
${pensioenRijen.join("\n")}

## Topinkomens

Personen naar persoonlijk bruto inkomen in ${top.jaar}, zoals CBS het telt: bij werknemers met de premies van de werkgever erbij. De modelinkomens zijn daarvoor terug geïndexeerd naar ${top.jaar}. Boven € ${nl(spec.inkomen.top.vanaf)} (${jaar}) volgt het inkomen van een werkende hoofdverdiener een Pareto-verdeling (alfa ${nl(spec.inkomen.top.alfa, 2)}); zie D-068.

| Klasse | CBS personen | Model | CBS gemiddeld | Model gemiddeld |
|---|---|---|---|---|
${topRijen.join("\n")}

Hoogste inkomen in de populatie: € ${nl(hoogste)} (${jaar}).

## Vermogen en box 3

Vermogen in box 3 op 1 januari ${vk.jaar} volgens CBS, toegekend naar 10%-groep gestandaardiseerd inkomen en leeftijd van de hoofdkostwinner en per 10%-groep geschaald op het CBS-totaal (D-073). De herweging stemt de totalen van banktegoeden en overige bezittingen af op CBS. Niet geïndexeerd.

| Bestanddeel | CBS | Model |
|---|---|---|
${vermogenRijen.join("\n")}

- Belasting box 3 in het model: € ${nl(bt.box3, 1)} mld, betaald door ${nl(box3Betalers)} huishoudens. Ter vergelijking: de raming is € ${nl(kal.controle.box3Mld, 1)} mld (zie de bron bij de controle, ook voor het jaar). Het model kent de tegenbewijsregeling niet en heeft geen box 3-vermogen van mensen buiten particuliere huishoudens.

## Uitkomsten huidig beleid

Begrip van het model, zonder de nominale zorgpremie (D-093); niet hetzelfde als het CBS-begrip hierboven.

- Onder de armoedegrens van CBS, Nibud en SCP (D-098): ${nl(basis.armoede.personen, 1)}% van de personen; kinderen ${nl(basis.armoede.kinderen, 1)}%. Ter vergelijking: ${nl(kal.armoede.personen, 1)}% en ${nl(kal.armoede.kinderen, 1)}% (zie de bron bij \`armoede\` in de kalibratiedoelen).
- Gini (gestandaardiseerd besteedbaar inkomen): ${nl(basis.gini, 3)}.
- Mediaan gestandaardiseerd besteedbaar inkomen: € ${nl(
  gewogenMediaan(
    basis.resultaten.map((r) => r.besteedbaar / r.equivalentie),
    basis.persoonsgewichten,
  ),
)}.

## Bronnen

${[kal.huishoudens.bron, kal.woningen.bron, kal.inkomen.bron, kal.inkomensbestanddelen.bron, kal.pensioenpremie.bron, kal.indexatie.bron, top.bron, top.werkgeverslasten.bron, vk.bron, kal.toeslagen.bron, kal.controle.bron].map((b) => `- ${b}`).join("\n")}
`;
const rapportPad = fileURLToPath(new URL(`../docs/kalibratie-${jaar}.md`, import.meta.url));
writeFileSync(rapportPad, rapport);

console.log(
  `${pop.length} huishoudens; herweging ${h.geconvergeerd ? "geconvergeerd" : "NIET geconvergeerd"} (${h.iteraties} iteraties)`,
);
for (const a of h.afwijkingen)
  if (Math.abs(a.relatief) > 0.01) console.log(`  afwijking ${pct(a.relatief)}  ${a.naam}`);
console.log(
  "schaalfactoren",
  Object.fromEntries(Object.entries(basis.schaal).map(([k, v]) => [k, nl(v, 3)])),
);
console.log("decielgrenzen", decielen.map((d) => pct(d.relatief)).join(" "));
console.log(`armoede ${nl(basis.armoede.personen, 1)}%, gini ${nl(basis.gini, 3)}`);
const buiten = Object.entries(basis.schaal).filter(([, v]) => v < 0.9 || v > 1.1);
if (buiten.length)
  console.warn(`WAARSCHUWING: schaalfactor buiten 0,9–1,1: ${buiten.map(([k]) => k).join(", ")}`);
