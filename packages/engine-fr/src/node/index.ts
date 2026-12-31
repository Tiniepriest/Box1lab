import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { leesYaml } from "@box1lab/kern";
import {
  valideerCandidat,
  valideerElection,
  valideerParametres,
  type Candidat,
  type Election,
  type Parametres,
} from "../index.ts";

/* Bestanden uit data/fr/ inlezen en valideren. Alleen voor Node (tests, scripts, de sitebuild). */

export const DATA_FR = fileURLToPath(new URL("../../../../data/fr/", import.meta.url));

const lees = (relatief: string): unknown =>
  leesYaml(readFileSync(join(DATA_FR, relatief), "utf8"), `data/fr/${relatief}`);

export function laadParametres(jaar: number): Parametres {
  return valideerParametres(lees(`parameters/${jaar}.yaml`), `data/fr/parameters/${jaar}.yaml`);
}

export function laadElections(): string[] {
  const map = join(DATA_FR, "elections");
  return readdirSync(map).filter((d) => existsSync(join(map, d, "election.yaml")));
}

export function laadElection(id: string): { election: Election; candidats: Candidat[] } {
  const map = `elections/${id}`;
  const election = valideerElection(lees(`${map}/election.yaml`), `data/fr/${map}/election.yaml`);
  const p = laadParametres(election.base_annee);
  const candidats = readdirSync(join(DATA_FR, map))
    .filter((f) => f.endsWith(".yaml") && f !== "election.yaml")
    .map((f) => valideerCandidat(lees(`${map}/${f}`), p, `data/fr/${map}/${f}`, election.fictif))
    // Altijd op achternaam, nooit op partij of peiling.
    .sort((a, b) => a.id.localeCompare(b.id, "fr"));
  return { election, candidats };
}
