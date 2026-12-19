import { z } from "zod";
import type { PersoonInvoer } from "./invoer.ts";
import { formatteerFouten } from "./parameters/schema.ts";
import type { PopulatieHuishouden } from "./populatie.ts";
import { pensioenpremieUitRegeling } from "./regels/pensioen.ts";

/*
 * Pensioenregelingen om op te zoeken in de rekenhulp bij "Eigen pensioenpremie per maand" (D-104), per jaar in
 * data/pensioenregelingen/<jaar>.yaml. Alleen regelingen waarvan het werknemersdeel als één getal is gepubliceerd:
 * geen bandbreedte en geen gemiddelde per fonds.
 *
 * Wie zijn regeling niet vindt, krijgt een schatting uit de nagebootste bevolking: wat werknemers met een
 * vergelijkbaar loon daar gemiddeld betalen (CBS, D-062).
 */

const pct = z.number().finite().min(0).max(100);
const bedrag = z.number().finite().nonnegative();

/** Eén premiedeel: het werknemersdeel in procent van het loon tussen franchise en maximum, bij voltijd. */
const deelSchema = z.strictObject({
  /** Werknemersdeel, in procent van het pensioengevend loon boven de franchise. */
  werknemer: pct,
  /** Franchise bij voltijd, per jaar. Bij deeltijd naar rato. */
  franchise: bedrag,
  /** Maximum pensioengevend loon bij voltijd, per jaar; null = geen maximum. */
  maximum: bedrag.nullable(),
  /** Wat dit deel is, als het niet het gewone ouderdoms- en nabestaandenpensioen is (bijvoorbeeld WIA-excedent). */
  omschrijving: z.string().optional(),
});

const regelingSchema = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9-]+$/),
    /** Waar je werkt, zoals bezoekers het zouden zeggen: "Verpleeg-, verzorgingshuizen en thuiszorg". */
    naam: z.string().min(1),
    /** Het pensioenfonds. */
    fonds: z.string().min(1),
    /** Extra woorden waarop je de regeling vindt (sector, beroep), in kleine letters. */
    zoekwoorden: z.array(z.string().min(1)),
    /** De premiedelen; leeg als de werkgever de premie bepaalt (`werkgeverBepaalt`). */
    delen: z.array(deelSchema),
    /**
     * Het werknemersdeel is het meeste dat de werkgever mag inhouden (zo publiceert het fonds het). Betaalt de
     * werkgever meer, dan betaalt de werknemer minder.
     */
    werknemerMaximaal: z.boolean().optional(),
    /** Geen vaste premie: de werkgever spreekt de premie en de verdeling af (verzekeraars, algemene pensioenfondsen). */
    werkgeverBepaalt: z.boolean().optional(),
    /** Uren van een volle werkweek waar de regeling mee rekent, als de bron die noemt. Alleen voor de uitleg. */
    urenPerWeek: z.number().positive().max(60).optional(),
    /**
     * Franchise en maximum zijn per gewerkt uur (uitzendwerk): de site vraagt dan hoeveel uur je per week werkt, in
     * plaats van welk deel van een volle week.
     */
    perUur: z.boolean().optional(),
    bron: z.string().min(1),
  })
  .superRefine((r, ctx) => {
    if (r.werkgeverBepaalt ? r.delen.length > 0 : r.delen.length === 0)
      ctx.addIssue({
        code: "custom",
        path: ["delen"],
        message: r.werkgeverBepaalt
          ? "een regeling waarbij de werkgever de premie bepaalt, heeft geen delen"
          : "minstens één premiedeel nodig (of werkgeverBepaalt: true)",
      });
    if (r.perUur && r.urenPerWeek)
      ctx.addIssue({
        code: "custom",
        path: ["urenPerWeek"],
        message: "een regeling per uur heeft geen volle werkweek",
      });
    if (r.werkgeverBepaalt && r.werknemerMaximaal)
      ctx.addIssue({
        code: "custom",
        path: ["werknemerMaximaal"],
        message: "kan niet samen met werkgeverBepaalt",
      });
  });

export const pensioenregelingenSchema = z.strictObject({
  jaar: z.number().int(),
  regelingen: z.array(regelingSchema),
});

export type PensioenRegelingDeel = z.infer<typeof deelSchema>;
export type PensioenRegelingFonds = z.infer<typeof regelingSchema>;
export type Pensioenregelingen = z.infer<typeof pensioenregelingenSchema>;

export function valideerPensioenregelingen(
  data: unknown,
  bestand = "pensioenregelingen",
): Pensioenregelingen {
  const r = pensioenregelingenSchema.safeParse(data);
  if (!r.success) throw new Error(formatteerFouten(r.error, bestand));
  const ids = new Set<string>();
  for (const x of r.data.regelingen) {
    if (x.id === GEMIDDELD)
      throw new Error(`${bestand}: id '${GEMIDDELD}' is gereserveerd voor het gemiddelde.`);
    if (ids.has(x.id)) throw new Error(`${bestand}: id '${x.id}' komt twee keer voor.`);
    ids.add(x.id);
  }
  return r.data;
}

/** Weken in een jaar, om uren per week om te rekenen naar uren per jaar. */
const WEKEN_PER_JAAR = 52;

/** Hoeveel je werkt: deel van een volle werkweek, of (bij een regeling per uur) uren per week. */
export type Werkomvang = { deeltijd: number } | { urenPerWeek: number };

/**
 * Werknemersdeel van de pensioenpremie per jaar volgens een regeling. De fondsen rekenen met het voltijdloon min de
 * franchise, maal de deeltijdfactor; dat is hetzelfde als franchise en maximum naar rato van de deeltijd. Bij een
 * regeling per uur tellen franchise en maximum per gewerkt uur.
 *
 * @param loon het echte bruto jaarloon (bij deeltijd het deeltijdloon), zoals het pensioengevend meetelt
 * @param omvang deel van een volle baan (0 tot en met 1), of uren per week bij een regeling per uur
 */
export function premieVolgensRegeling(
  loon: number,
  omvang: Werkomvang,
  regeling: PensioenRegelingFonds,
): number {
  if (loon <= 0) return 0;
  // Factor waarmee franchise en maximum uit de data vermenigvuldigd worden.
  const f = regeling.perUur
    ? "urenPerWeek" in omvang
      ? Math.max(0, omvang.urenPerWeek) * WEKEN_PER_JAAR
      : 0
    : "deeltijd" in omvang
      ? Math.min(1, Math.max(0, omvang.deeltijd))
      : 0;
  if (f === 0) return 0;
  return regeling.delen.reduce(
    (som, d) =>
      som +
      pensioenpremieUitRegeling(loon / f, {
        werknemer: d.werknemer,
        franchise: d.franchise,
        aftoppingsgrens: d.maximum ?? Infinity,
      }) *
        f,
    0,
  );
}

/**
 * Regelingen die passen bij een zoekterm: in de naam, het fonds of de zoekwoorden, zonder op hoofdletters te letten.
 * Regelingen waarbij de zoekterm in de naam of het fonds staat, komen eerst ("uwv" zit ook in "bouwvakker").
 */
export function zoekRegelingen(
  regelingen: readonly PensioenRegelingFonds[],
  zoek: string,
): PensioenRegelingFonds[] {
  const woorden = zoek.toLowerCase().split(/\s+/).filter(Boolean);
  if (!woorden.length) return [...regelingen];
  const past = (tekst: string) => woorden.every((w) => tekst.toLowerCase().includes(w));
  const gevonden = regelingen.filter((r) => past([r.naam, r.fonds, ...r.zoekwoorden].join(" ")));
  const opNaam = gevonden.filter((r) => past(`${r.naam} ${r.fonds}`));
  return [...opNaam, ...gevonden.filter((r) => !opNaam.includes(r))];
}

/** Gemiddelde premie als deel van het loon, per loonklasse: `tot` is de bovengrens van het jaarloon (null = geen). */
export type PensioenSchatting = { tot: number | null; percentage: number }[];

/**
 * Wat werknemers in de nagebootste bevolking gemiddeld aan pensioenpremie betalen, per loonklasse, alleen wie premie
 * betaalt. De klassen zijn even groot (gewogen naar huishoudens); de laatste heeft geen bovengrens (`null`).
 * Werkende AOW'ers en ondernemers tellen niet mee.
 */
export function pensioenSchatting(
  huishoudens: readonly PopulatieHuishouden[],
  klassen = 20,
): PensioenSchatting {
  const deelnemers: { loon: number; premie: number; gewicht: number }[] = [];
  for (const h of huishoudens)
    for (const l of h.leden)
      if (l.soort === "werk" && !l.ondernemer && !l.aowLeeftijd && typeof l.pensioenpremie === "number")
        if (l.inkomen > 0 && l.pensioenpremie > 0)
          deelnemers.push({ loon: l.inkomen, premie: l.pensioenpremie, gewicht: h.gewicht });
  deelnemers.sort((a, b) => a.loon - b.loon);
  const totaal = deelnemers.reduce((s, x) => s + x.gewicht, 0);
  const uit: PensioenSchatting = [];
  let cum = 0;
  let loon = 0;
  let premie = 0;
  for (const x of deelnemers) {
    cum += x.gewicht;
    loon += x.gewicht * x.loon;
    premie += x.gewicht * x.premie;
    if (cum >= (totaal * (uit.length + 1)) / klassen && uit.length < klassen - 1) {
      uit.push({ tot: x.loon, percentage: (premie / loon) * 100 });
      loon = 0;
      premie = 0;
    }
  }
  if (loon > 0) uit.push({ tot: null, percentage: (premie / loon) * 100 });
  return uit;
}

/** Wat de rekenhulp op de site nodig heeft: de regelingen van het jaar en de schatting. */
export interface PensioenHulp {
  regelingen: PensioenRegelingFonds[];
  schatting: PensioenSchatting;
}

/** Geschatte pensioenpremie per jaar bij een jaarloon, volgens de klassen van `pensioenSchatting`. */
export function geschattePensioenpremie(loon: number, schatting: PensioenSchatting): number {
  if (loon <= 0 || !schatting.length) return 0;
  const klasse = schatting.find((k) => k.tot === null || loon <= k.tot) ?? schatting.at(-1)!;
  return (loon * klasse.percentage) / 100;
}

/** Het id waarmee de invoer naar het gemiddelde verwijst in plaats van naar een regeling (D-106). */
export const GEMIDDELD = "gemiddeld";

/** Welke regeling (of het gemiddelde) een persoon in de rekenhulp koos, met deeltijd of uren (D-106). */
export type PensioenKoppeling = NonNullable<PersoonInvoer["pensioenregeling"]>;

/**
 * De premie per jaar bij een jaarloon volgens wat de bezoeker in de rekenhulp koos: de regeling met dezelfde
 * deeltijd of uren, of het gemiddelde. Zo rekent de premie mee als het loon verandert, met franchise en maximum
 * (D-106). Geeft null als de regeling er (dit jaar) niet meer is of geen bedrag heeft.
 */
export function premieVolgensKoppeling(
  loon: number,
  koppeling: PensioenKoppeling,
  hulp: PensioenHulp,
): number | null {
  if (koppeling.id === GEMIDDELD) return geschattePensioenpremie(loon, hulp.schatting);
  const regeling = hulp.regelingen.find((r) => r.id === koppeling.id);
  if (!regeling || regeling.werkgeverBepaalt) return null;
  return premieVolgensRegeling(
    loon,
    regeling.perUur ? { urenPerWeek: koppeling.urenPerWeek ?? 0 } : { deeltijd: koppeling.deeltijd ?? 1 },
    regeling,
  );
}
