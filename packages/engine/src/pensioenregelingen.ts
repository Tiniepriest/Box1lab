import { z } from "zod";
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

const regelingSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** Waar je werkt, zoals bezoekers het zouden zeggen: "Verpleeg-, verzorgingshuizen en thuiszorg". */
  naam: z.string().min(1),
  /** Het pensioenfonds. */
  fonds: z.string().min(1),
  /** Extra woorden waarop je de regeling vindt (sector, beroep), in kleine letters. */
  zoekwoorden: z.array(z.string().min(1)),
  delen: z.array(deelSchema).min(1),
  bron: z.string().min(1),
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
    if (ids.has(x.id)) throw new Error(`${bestand}: id '${x.id}' komt twee keer voor.`);
    ids.add(x.id);
  }
  return r.data;
}

/**
 * Werknemersdeel van de pensioenpremie per jaar volgens een regeling. De fondsen rekenen met het voltijdloon min de
 * franchise, maal de deeltijdfactor; dat is hetzelfde als franchise en maximum naar rato van de deeltijd.
 *
 * @param loon het echte bruto jaarloon (bij deeltijd het deeltijdloon), zoals het pensioengevend meetelt
 * @param deeltijd deel van een volle baan, 0 tot en met 1
 */
export function premieVolgensRegeling(
  loon: number,
  deeltijd: number,
  regeling: PensioenRegelingFonds,
): number {
  const f = Math.min(1, Math.max(0, deeltijd));
  if (f === 0 || loon <= 0) return 0;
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

/** Regelingen die passen bij een zoekterm: in de naam, het fonds of de zoekwoorden, zonder op hoofdletters te letten. */
export function zoekRegelingen(
  regelingen: readonly PensioenRegelingFonds[],
  zoek: string,
): PensioenRegelingFonds[] {
  const woorden = zoek.toLowerCase().split(/\s+/).filter(Boolean);
  if (!woorden.length) return [...regelingen];
  return regelingen.filter((r) => {
    const tekst = [r.naam, r.fonds, ...r.zoekwoorden].join(" ").toLowerCase();
    return woorden.every((w) => tekst.includes(w));
  });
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
