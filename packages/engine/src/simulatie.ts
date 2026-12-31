import { berekenHuishouden, type Resultaat } from "./huishouden.ts";
import { eigenRisicoPerVolwassene, onderArmoedegrens, type Armoede } from "./metrics/armoede.ts";
import { deelInDecielen } from "./metrics/decielen.ts";
import { gini } from "./metrics/gini.ts";
import { deelInGroepen, indelingen } from "./metrics/groepen.ts";
import { winnaarsKlasse } from "./metrics/winnaars.ts";
import type { Kalibratie, Parameters } from "./parameters/schema.ts";
import type { PopulatieHuishouden } from "./populatie.ts";

/** Posten in het overheidssaldo, in de volgorde waarin ze getoond worden. */
export const POSTEN = [
  { id: "box1", label: "Belasting box 1: tarieven, vrijstelling en kortingen" },
  { id: "eigenWoning", label: "Eigen woning: hypotheekrenteaftrek en forfait" },
  { id: "box3", label: "Box 3: sparen en beleggen" },
  { id: "overigeAftrek", label: "Overige aftrekposten" },
  { id: "zorgtoeslag", label: "Zorgtoeslag" },
  { id: "huurtoeslag", label: "Huurtoeslag" },
  { id: "kgb", label: "Kindgebonden budget" },
  { id: "kot", label: "Kinderopvangtoeslag" },
  { id: "kinderbijslag", label: "Kinderbijslag" },
  { id: "zvw", label: "Inkomensafhankelijke bijdrage Zvw (AOW'ers)" },
  { id: "uitkeringen", label: "Uitkeringen en AOW (netto-koppeling)" },
  { id: "basisinkomen", label: "Basisinkomen" },
] as const;

export type PostId = (typeof POSTEN)[number]["id"];

/** Totalen over de populatie. Geldbedragen in miljard euro per jaar. */
export interface Totalen {
  /** Box 1-belasting na het effect van de eigen woning. */
  belasting: number;
  /** Belastingvoordeel van de eigen woning (zit al in belasting). */
  eigenWoning: number;
  box3: number;
  zvw: number;
  kinderbijslag: number;
  zorgtoeslag: number;
  huurtoeslag: number;
  kgb: number;
  kot: number;
  uitkeringKosten: number;
  basisinkomen: number;
  hypotheekrente: number;
  huishoudens: number;
  personen: number;
}

export interface Schaalfactoren {
  ib: number;
  zorgtoeslag: number;
  huurtoeslag: number;
  kgb: number;
  kot: number;
}

export function totalen(
  resultaten: readonly Resultaat[],
  populatie: readonly PopulatieHuishouden[],
): Totalen {
  const t: Totalen = {
    belasting: 0,
    eigenWoning: 0,
    box3: 0,
    zvw: 0,
    kinderbijslag: 0,
    zorgtoeslag: 0,
    huurtoeslag: 0,
    kgb: 0,
    kot: 0,
    uitkeringKosten: 0,
    basisinkomen: 0,
    hypotheekrente: 0,
    huishoudens: 0,
    personen: 0,
  };
  resultaten.forEach((r, i) => {
    const h = populatie[i]!;
    const w = h.gewicht;
    t.belasting += r.belasting * w;
    t.eigenWoning += r.eigenWoning * w;
    t.box3 += r.box3 * w;
    t.zvw += r.zvw * w;
    t.kinderbijslag += r.kinderbijslag * w;
    t.zorgtoeslag += r.zorgtoeslag * w;
    t.huurtoeslag += r.huurtoeslag * w;
    t.kgb += r.kgb * w;
    t.kot += r.kot * w;
    t.uitkeringKosten += r.uitkeringKosten * w;
    t.basisinkomen += r.basisinkomen * w;
    t.hypotheekrente += h.hypotheekrente * w;
    t.huishoudens += w;
    t.personen += (r.volwassenen + r.kinderen) * w;
  });
  for (const k of [
    "belasting",
    "eigenWoning",
    "box3",
    "zvw",
    "kinderbijslag",
    "zorgtoeslag",
    "huurtoeslag",
    "kgb",
    "kot",
    "uitkeringKosten",
    "basisinkomen",
    "hypotheekrente",
  ] as const) {
    t[k] /= 1e9;
  }
  return t;
}

/** Alles wat over het huidige beleid vastligt en bij elk scenario wordt hergebruikt. */
export interface Basis {
  params: Parameters;
  populatie: readonly PopulatieHuishouden[];
  resultaten: Resultaat[];
  totalen: Totalen;
  kalibratie: Kalibratie;
  schaal: Schaalfactoren;
  /** Huishoudgewicht × aantal personen. */
  persoonsgewichten: number[];
  /** Deciel (0–9) per huishouden, naar gestandaardiseerd besteedbaar inkomen onder het huidige beleid. */
  decielen: number[];
  /** Per indeling uit `indelingen(params)` de groep van elk huishouden, onder het huidige beleid (D-094). */
  groepen: number[][];
  /** Gemiddeld verbruik van het verplicht eigen risico per volwassene, euro per jaar (voor de armoedetoets). */
  eigenRisico: number;
  /** Personen en kinderen onder de armoedegrens van CBS, Nibud en SCP (D-098). */
  armoede: Armoede;
  gini: number;
  /** Aantal volwassenen (ook meerderjarige kinderen): wie een basisinkomen zou krijgen. */
  volwassenen: number;
}

export function maakBasis(
  params: Parameters,
  populatie: readonly PopulatieHuishouden[],
  kalibratie: Kalibratie,
): Basis {
  const resultaten = populatie.map((h) => berekenHuishouden(h, params));
  const t = totalen(resultaten, populatie);
  // Toeslagen worden geschaald naar de raming van Dienst Toeslagen. De belasting niet: voor box 1 alleen bestaat
  // geen gepubliceerd totaal (zie docs/DECISIONS.md D-022); die volgt uit de herwogen inkomensverdeling.
  const d = kalibratie.toeslagen;
  const schaal: Schaalfactoren = {
    ib: 1,
    zorgtoeslag: d.zorgtoeslag.bedragMld / t.zorgtoeslag,
    huurtoeslag: d.huurtoeslag.bedragMld / t.huurtoeslag,
    kgb: d.kindgebondenBudget.bedragMld / t.kgb,
    kot: d.kinderopvangtoeslag.bedragMld / t.kot,
  };
  const persoonsgewichten = populatie.map(
    (h, i) => h.gewicht * (resultaten[i]!.volwassenen + resultaten[i]!.kinderen),
  );
  const gestandaardiseerd = resultaten.map((r) => r.besteedbaar / r.equivalentie);
  const huishoudgewichten = populatie.map((h) => h.gewicht);
  const eigenRisico = eigenRisicoPerVolwassene(populatie, huishoudgewichten, params);
  return {
    params,
    populatie,
    resultaten,
    totalen: t,
    kalibratie,
    schaal,
    persoonsgewichten,
    decielen: deelInDecielen(gestandaardiseerd, persoonsgewichten),
    groepen: deelInGroepen(params, populatie, resultaten),
    eigenRisico,
    armoede: onderArmoedegrens(populatie, resultaten, huishoudgewichten, params, eigenRisico),
    gini: gini(gestandaardiseerd, persoonsgewichten),
    volwassenen: populatie.reduce(
      (s, h) =>
        s + h.gewicht * (h.leden.length + h.kinderen.filter((l) => l >= params.zorg.volwassenVanaf).length),
      0,
    ),
  };
}

export interface DecielEffect {
  /** Gemiddelde verandering besteedbaar inkomen per huishouden, euro per jaar. */
  gemiddeld: number;
  /** Verandering als percentage van het besteedbaar inkomen van het deciel. */
  relatief: number;
  /** Aandeel personen (%) per winnaars-klasse: [verlies groot, verlies, ~0, winst, winst groot]. */
  aandelen: number[];
  /** Aandeel van alle personen (%) dat in deze groep valt. */
  omvang: number;
}

export interface Uitkomst {
  params: Parameters;
  resultaten: Resultaat[];
  totalen: Totalen;
  /** Effect per post op het overheidssaldo, miljard euro per jaar (positief = gunstig voor de overheid). */
  posten: Record<PostId, number>;
  saldoMld: number;
  armoede: Armoede;
  gini: number;
  decielen: DecielEffect[];
  /** Per indeling uit `indelingen(params)` het effect per groep, zoals bij de decielen (D-094). */
  groepen: DecielEffect[][];
  /** Aandeel personen (%) per winnaars-klasse over de hele bevolking. */
  winnaars: number[];
}

/** Telt per groep de verandering op; `effecten` maakt er gemiddelden en aandelen van. */
class Teller {
  private g: { d: number; b: number; w: number; pw: number; sh: number[] }[];
  constructor(n: number) {
    this.g = Array.from({ length: n }, () => ({ d: 0, b: 0, w: 0, pw: 0, sh: [0, 0, 0, 0, 0] }));
  }
  tel(groep: number, delta: number, besteedbaar: number, w: number, pw: number, klasse: number) {
    const g = this.g[groep]!;
    g.d += delta * w;
    g.b += besteedbaar * w;
    g.w += w;
    g.pw += pw;
    g.sh[klasse]! += pw;
  }
  /** Een lege groep krijgt nullen. */
  effecten(totaalPw: number): DecielEffect[] {
    return this.g.map((g) => ({
      gemiddeld: g.w ? g.d / g.w : 0,
      relatief: g.b ? (g.d / g.b) * 100 : 0,
      aandelen: g.sh.map((v) => (g.pw ? (v / g.pw) * 100 : 0)),
      omvang: (g.pw / totaalPw) * 100,
    }));
  }
}

function totaalOverig(posten: Record<string, number>): number {
  return Object.values(posten).reduce((s, x) => s + x, 0);
}

/**
 * Verandering van wat een huishouden te besteden heeft, van uitkomst `a` naar uitkomst `b`. De nominale zorgpremie
 * hoort niet bij `besteedbaar` (D-093), maar verandert die premie door beleid, dan telt dat hier mee, net als bij
 * `effectVoorHuishouden` (D-115, D-119). Zonder ander premiebedrag is dit gewoon het verschil in `besteedbaar`.
 */
export function verschilBesteedbaar(a: Resultaat, b: Resultaat): number {
  return b.besteedbaar - a.besteedbaar - (b.zorgpremie - a.zorgpremie);
}

/** Rekent een scenario door op de populatie en vergelijkt het met de basis. */
export function simuleer(basis: Basis, scenario: Parameters): Uitkomst {
  const { populatie, schaal } = basis;
  const bt = basis.totalen;
  const resultaten = populatie.map((h) => berekenHuishouden(h, scenario, basis.params));
  const t = totalen(resultaten, populatie);
  // Overige aftrekposten: wat het scenario van de posten overlaat (per post, en dan de niveau-knop), vergeleken met de
  // basis (D-118). Basis en scenario horen bij hetzelfde jaar; anders telt het verschil in de posten tussen de jaren mee.
  const overig = scenario.overigeAftrekposten;
  const overigBasis = basis.params.overigeAftrekposten;

  const posten: Record<PostId, number> = {
    box1: (t.belasting + t.eigenWoning - (bt.belasting + bt.eigenWoning)) * schaal.ib,
    eigenWoning: (bt.eigenWoning - t.eigenWoning) * schaal.ib,
    box3: t.box3 - bt.box3,
    overigeAftrek:
      totaalOverig(overigBasis.posten) * (overigBasis.niveau / 100) -
      totaalOverig(overig.posten) * (overig.niveau / 100),
    zorgtoeslag: (bt.zorgtoeslag - t.zorgtoeslag) * schaal.zorgtoeslag,
    huurtoeslag: (bt.huurtoeslag - t.huurtoeslag) * schaal.huurtoeslag,
    kgb: (bt.kgb - t.kgb) * schaal.kgb,
    kot: (bt.kot - t.kot) * schaal.kot,
    kinderbijslag: bt.kinderbijslag - t.kinderbijslag,
    zvw: t.zvw - bt.zvw,
    uitkeringen: -t.uitkeringKosten * schaal.ib,
    basisinkomen: bt.basisinkomen - t.basisinkomen,
  };

  const grenzen = basis.params.methodiek.winnaarsGrenzen;
  const dec = new Teller(10);
  const groepen = indelingen(basis.params).map((ind) => new Teller(ind.groepen.length));
  const alle = [0, 0, 0, 0, 0];
  let alleW = 0;
  resultaten.forEach((r, i) => {
    const a = basis.resultaten[i]!;
    const w = populatie[i]!.gewicht;
    const pw = basis.persoonsgewichten[i]!;
    const delta = verschilBesteedbaar(a, r);
    const klasse = winnaarsKlasse((delta / Math.max(1, a.besteedbaar)) * 100, grenzen);
    dec.tel(basis.decielen[i]!, delta, a.besteedbaar, w, pw, klasse);
    basis.groepen.forEach((ind, j) => groepen[j]!.tel(ind[i]!, delta, a.besteedbaar, w, pw, klasse));
    alle[klasse]! += pw;
    alleW += pw;
  });

  return {
    params: scenario,
    resultaten,
    totalen: t,
    posten,
    saldoMld: Object.values(posten).reduce((a, b) => a + b, 0),
    // De armoedegrens zelf blijft die van het huidige beleid; alleen inkomens en lasten veranderen.
    armoede: onderArmoedegrens(
      populatie,
      resultaten,
      populatie.map((h) => h.gewicht),
      basis.params,
      basis.eigenRisico,
    ),
    // Een andere zorgpremie door beleid telt ook hier mee (D-119).
    gini: gini(
      resultaten.map(
        (r, i) =>
          (basis.resultaten[i]!.besteedbaar + verschilBesteedbaar(basis.resultaten[i]!, r)) / r.equivalentie,
      ),
      basis.persoonsgewichten,
    ),
    decielen: dec.effecten(alleW),
    groepen: groepen.map((t) => t.effecten(alleW)),
    winnaars: alle.map((v) => (v / alleW) * 100),
  };
}
