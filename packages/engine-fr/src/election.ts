import { z } from "zod";
import { bestaatParameter, datumSchema, formatteerFouten, type Wijziging } from "@box1lab/kern";
import { calculer } from "./calcul.ts";
import type { Foyer } from "./foyer.ts";
import { appliquer, type Parametres } from "./schema.ts";

/*
 * Verkiezingsmodule voor Frankrijk. Een kandidaat is een lijst maatregelen op de regels van `base_annee`, zoals ze in
 * de wet staan. Beide kanten rekenen met hetzelfde huishouden en hetzelfde brutoloon, voor een heel jaar.
 * Werkwijze: docs/fr/METHODE-ELECTIONS.md.
 */

const tekst = z.strictObject({ fr: z.string().min(1), en: z.string().min(1) });
export type Tekst = z.infer<typeof tekst>;

export const electionSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  nom: tekst,
  /** Datum van elke ronde. */
  tours: z.array(datumSchema).min(1).max(2),
  /** Staan de data vast in een decreet? */
  dates_officielles: z.boolean(),
  base_annee: z.number().int(),
  /** Verzonnen kandidaten, alleen om de module te laten zien. */
  fictif: z.boolean(),
  /** Wie controleert: aparte AI-agents of een mens. De site meldt dit. */
  controle: z.enum(["agents", "personne"]),
});

const changement = z.strictObject({
  parametre: z.string().min(1),
  type: z.enum(["plus", "facteur", "valeur"]),
  valeur: z.unknown(),
});

const sourceSchema = z.strictObject({
  type: z.enum(["programme", "site", "amendement", "discours", "media"]),
  titre: z.string().min(1),
  date: datumSchema,
  url: z.url(),
  page: z.number().int().positive().optional(),
});

const mesureSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  libelle: tekst,
  categorie: z.enum(["ir", "csg", "cotisations", "famille", "prime_activite", "retraite"]),
  changements: z.array(changement).min(1),
  source: sourceSchema,
  certitude: z.enum(["haute", "moyenne", "basse"]),
  explication: tekst.optional(),
  /** Wanneer het plan zou ingaan, in woorden. */
  entree_en_vigueur: tekst.optional(),
});

const controle = z.strictObject({
  date: datumSchema,
  resultat: z.enum(["accord", "ecart"]),
  note: z.string().default(""),
});

export const candidatSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  nom: z.string().min(1),
  parti: z.string().min(1),
  statut_candidat: z.enum(["annonce", "officiel", "retire", "exclu"]),
  statut_programme: z.enum(["aucun", "partiel", "complet"]),
  statut: z.enum(["concept", "publie"]),
  /** Datum waarop de eigenaar akkoord gaf voor publicatie. */
  accord_proprietaire: datumSchema.optional(),
  controles: z
    .strictObject({ source: controle.optional(), calcul: controle.optional(), langue: controle.optional() })
    .default({}),
  mesures: z.array(mesureSchema),
  /** Maatregelen zonder bruikbaar getal. De bron is verplicht bij publicatie. */
  non_calcule: z.array(tekst.extend({ source: sourceSchema.optional() })).default([]),
});

export type Election = z.infer<typeof electionSchema>;
export type Candidat = z.infer<typeof candidatSchema>;
export type Mesure = Candidat["mesures"][number];

export function valideerElection(data: unknown, bestand = "election"): Election {
  const r = electionSchema.safeParse(data);
  if (!r.success) throw new Error(formatteerFouten(r.error, bestand));
  return r.data;
}

export function changements(m: Mesure): Wijziging[] {
  return m.changements.map(({ parametre: parameter, type, valeur }) =>
    type === "valeur"
      ? { parameter, zet: valeur }
      : type === "plus"
        ? { parameter, plus: valeur as number }
        : { parameter, maal: valeur as number },
  );
}

export function valideerCandidat(
  data: unknown,
  p: Parametres,
  bestand = "candidat",
  fictif = false,
): Candidat {
  const r = candidatSchema.safeParse(data);
  if (!r.success) throw new Error(formatteerFouten(r.error, bestand));
  const c = r.data;
  const fouten: string[] = [];
  const ids = new Set<string>();
  for (const m of c.mesures) {
    if (ids.has(m.id)) fouten.push(`${bestand}: maatregel '${m.id}' komt twee keer voor`);
    ids.add(m.id);
    for (const w of m.changements) {
      if (!bestaatParameter(p, w.parametre))
        fouten.push(`${bestand}: maatregel '${m.id}' gebruikt onbekende parameter '${w.parametre}'`);
      if (w.type !== "valeur" && typeof w.valeur !== "number")
        fouten.push(`${bestand}: maatregel '${m.id}': '${w.type}' vraagt een getal`);
    }
    if (m.certitude !== "haute" && !m.explication)
      fouten.push(`${bestand}: maatregel '${m.id}' heeft zekerheid '${m.certitude}' maar geen uitleg`);
    if (m.source.type === "media" && m.certitude !== "basse")
      fouten.push(`${bestand}: maatregel '${m.id}' komt alleen uit de media en krijgt dus zekerheid 'basse'`);
  }
  if (c.statut === "publie" && !fictif) {
    if (c.statut_candidat !== "officiel")
      fouten.push(`${bestand}: publiceren kan pas als de kandidaat op de officiële lijst staat`);
    for (const k of ["source", "calcul", "langue"] as const)
      if (c.controles[k]?.resultat !== "accord")
        fouten.push(`${bestand}: publiceren kan pas na een geslaagde controle '${k}'`);
    if (c.non_calcule.some((n) => !n.source))
      fouten.push(`${bestand}: publiceren kan pas als elke regel onder non_calcule een bron heeft`);
    if (!c.accord_proprietaire) fouten.push(`${bestand}: publiceren kan pas na akkoord van de eigenaar`);
  }
  if (!fouten.length) {
    try {
      appliquer(p, c.mesures.flatMap(changements), bestand);
    } catch (e) {
      fouten.push((e as Error).message);
    }
  }
  if (fouten.length) throw new Error(fouten.join("\n"));
  return c;
}

export interface EffetMesure {
  mesure: Mesure;
  /** Verandering van het besteedbaar inkomen, euro per jaar. */
  effet: number;
}

/**
 * Effect van een plan op één huishouden, tegenover `base`. De maatregelen worden stapelend toegepast; de effecten
 * tellen op tot het totaal. Maatregelen met lage zekerheid doen niet mee in het totaal.
 */
export function effetCandidat(
  f: Foyer,
  base: Parametres,
  c: Candidat,
): { total: number; parMesure: EffetMesure[]; hors_total: Mesure[] } {
  let vorige = calculer(f, base).disponible;
  const start = vorige;
  let p = base;
  const parMesure: EffetMesure[] = [];
  for (const mesure of c.mesures.filter((m) => m.certitude !== "basse")) {
    p = appliquer(p, changements(mesure), c.id);
    const nu = calculer(f, p).disponible;
    parMesure.push({ mesure, effet: nu - vorige });
    vorige = nu;
  }
  return { total: vorige - start, parMesure, hors_total: c.mesures.filter((m) => m.certitude === "basse") };
}
