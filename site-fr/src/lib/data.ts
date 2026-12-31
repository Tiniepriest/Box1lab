import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { leesYaml } from "@box1lab/kern";
import { foyerSchema } from "@box1lab/engine-fr";
import { DATA_FR, laadElection, laadParametres } from "@box1lab/engine-fr/node";

/* Data voor de site, ingelezen tijdens het bouwen. */

const tekst = z.strictObject({ fr: z.string(), en: z.string() });
const laboSchema = z.strictObject({
  boutons: z.array(
    z.strictObject({
      id: z.string(),
      parametre: z.string(),
      type: z.enum(["taux", "montant", "parts"]),
      min: z.number(),
      max: z.number(),
      pas: z.number(),
      libelle: tekst,
    }),
  ),
  exemples: z.array(z.strictObject({ id: z.string(), libelle: tekst, foyer: foyerSchema })),
});
const perSchema = z.strictObject({
  versement: z.number(),
  annees: z.number(),
  rendement: z.number(),
  taux_sortie: z.number(),
  taux_gains: z.number(),
  bron: z.unknown(),
});
export type Labo = z.infer<typeof laboSchema>;
export type Bouton = Labo["boutons"][number];
export type Exemple = Labo["exemples"][number];

/** Vaste spaties in Franse teksten uit de databestanden, zodat "10 %" en "48 900 €" niet afbreken. */
const typographie = (s: string) =>
  s
    .replace(/ (?=[%€:;!?»])/g, "\u00a0")
    .replace(/« /g, "«\u00a0")
    .replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u202f");
function typo<T>(x: T, sleutel = ""): T {
  if (typeof x === "string") return (sleutel === "fr" || sleutel === "texte" ? typographie(x) : x) as T;
  if (Array.isArray(x)) return x.map((v) => typo(v)) as T;
  if (x && typeof x === "object")
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typo(v, k)])) as T;
  return x;
}

const lees = (f: string) => leesYaml(readFileSync(join(DATA_FR, f), "utf8"), `data/fr/${f}`);

export const params = typo(laadParametres(2027));
export const labo = typo(laboSchema.parse(lees("labo.yaml")));
export const perDefaut = perSchema.parse(lees("per.yaml"));
export const presidentielle = typo(laadElection("presidentielle-2027"));
export const exemple = typo(laadElection("exemple"));
