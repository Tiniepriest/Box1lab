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

const lees = (f: string) => leesYaml(readFileSync(join(DATA_FR, f), "utf8"), `data/fr/${f}`);

export const params = laadParametres(2027);
export const labo = laboSchema.parse(lees("labo.yaml"));
export const perDefaut = perSchema.parse(lees("per.yaml"));
export const presidentielle = laadElection("presidentielle-2027");
export const exemple = laadElection("exemple");
