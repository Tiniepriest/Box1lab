import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import {
  leesYaml,
  valideerKalibratie,
  valideerParameters,
  valideerPopulatie,
  valideerPreset,
  valideerVoorbeelden,
  valideerLabKnoppen,
  basispadParameters,
  valideerPartij,
  valideerVerkiezing,
  valideerChangelog,
  valideerBox3Werkelijk,
  valideerGiniLanden,
  valideerPensioenregelingen,
  type Kalibratie,
  type Parameters,
  type Populatie,
  type Preset,
  type Voorbeelden,
  type LabKnoppen,
  type Partij,
  type Verkiezing,
  type Changelog,
  type Box3Werkelijk,
  type GiniLanden,
  type Pensioenregelingen,
} from "../index.ts";

/*
 * Bestanden uit data/ inlezen en valideren. Alleen voor Node (tests, scripts, de sitebuild);
 * de rekenkern zelf doet geen bestandstoegang.
 */

export const DATA_MAP = fileURLToPath(new URL("../../../../data/", import.meta.url));

function lees(relatief: string): unknown {
  return leesYaml(readFileSync(join(DATA_MAP, relatief), "utf8"), `data/${relatief}`);
}

/** De jaren waarvoor een parameterbestand bestaat, oplopend. */
export function parameterJaren(): number[] {
  return readdirSync(join(DATA_MAP, "parameters"))
    .map((f) => /^(\d{4})\.yaml$/.exec(f)?.[1])
    .filter((j): j is string => !!j)
    .map(Number)
    .sort((a, b) => a - b);
}

/** De jaren waarvoor kalibratiedoelen bestaan (en dus een nagebootste bevolking), oplopend. */
export function kalibratieJaren(): number[] {
  return readdirSync(join(DATA_MAP, "kalibratie"))
    .map((f) => /^(\d{4})\.yaml$/.exec(f)?.[1])
    .filter((j): j is string => !!j)
    .map(Number)
    .sort((a, b) => a - b);
}

export function laadParameters(jaar: number): Parameters {
  return valideerParameters(lees(`parameters/${jaar}.yaml`), `data/parameters/${jaar}.yaml`);
}

export function laadKalibratie(jaar: number): Kalibratie {
  return valideerKalibratie(lees(`kalibratie/${jaar}.yaml`), `data/kalibratie/${jaar}.yaml`);
}

/** De herwogen populatie, gemaakt door `npm run kalibreer`. */
export function laadPopulatie(jaar: number): Populatie {
  const pad = join(DATA_MAP, `populatie/${jaar}.json`);
  return valideerPopulatie(JSON.parse(readFileSync(pad, "utf8")), `data/populatie/${jaar}.json`);
}

/** Alle presets, gevalideerd tegen de parameters en gesorteerd op `volgorde`. */
export function laadPresets(params: Parameters): Preset[] {
  return readdirSync(join(DATA_MAP, "presets"))
    .filter((f) => f.endsWith(".yaml"))
    .map((f) => {
      const preset = valideerPreset(lees(`presets/${f}`), params, `data/presets/${f}`);
      if (`${preset.id}.yaml` !== f)
        throw new Error(`data/presets/${f}: id '${preset.id}' moet gelijk zijn aan de bestandsnaam.`);
      return preset;
    })
    .sort((a, b) => a.volgorde - b.volgorde);
}

export function laadVoorbeelden(): Voorbeelden {
  return valideerVoorbeelden(lees("voorbeelden/huishoudens.yaml"), "data/voorbeelden/huishoudens.yaml");
}

export function laadLabKnoppen(params: Parameters): LabKnoppen {
  return valideerLabKnoppen(lees("lab/knoppen.yaml"), params, "data/lab/knoppen.yaml");
}

/** Alle verkiezingen in data/verkiezingen/ (mappen met een verkiezing.yaml). */
export function laadVerkiezingen(): string[] {
  return readdirSync(join(DATA_MAP, "verkiezingen"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}

/**
 * Een verkiezing met haar partijen, gevalideerd tegen de parameters van het basispad. Met `metConcepten` ook
 * partijen die nog niet gepubliceerd zijn (voor de previewmodus).
 */
export function laadVerkiezing(
  id: string,
  metConcepten = false,
): { verkiezing: Verkiezing; partijen: Partij[]; params: Parameters } {
  const map = `verkiezingen/${id}`;
  const verkiezing = valideerVerkiezing(lees(`${map}/verkiezing.yaml`), `data/${map}/verkiezing.yaml`);
  if (verkiezing.id !== id)
    throw new Error(`data/${map}/verkiezing.yaml: id '${verkiezing.id}' moet gelijk zijn aan de mapnaam.`);
  const params = basispadParameters(verkiezing, laadParameters(verkiezing.basispad.jaar));
  const partijen = readdirSync(join(DATA_MAP, map))
    .filter((f) => f.endsWith(".yaml") && f !== "verkiezing.yaml")
    .map((f) => {
      const p = valideerPartij(lees(`${map}/${f}`), params, `data/${map}/${f}`, verkiezing.vierOgen);
      if (`${p.id}.yaml` !== f)
        throw new Error(`data/${map}/${f}: id '${p.id}' moet gelijk zijn aan de bestandsnaam.`);
      return p;
    })
    .filter((p) => metConcepten || p.status === "gepubliceerd")
    .sort((a, b) => a.naam.localeCompare(b.naam, "nl"));
  return { verkiezing, partijen, params };
}

/** De publieke lijst van wijzigingen, nieuwste bovenaan. */
/** Jaren waarvoor er regels voor box 3 op basis van werkelijk rendement zijn (data/vooruitblik/box3-<jaar>.yaml). */
export function box3VooruitblikJaren(): number[] {
  return readdirSync(join(DATA_MAP, "vooruitblik"))
    .map((f) => /^box3-(\d{4})\.yaml$/.exec(f)?.[1])
    .filter((j): j is string => j !== undefined)
    .map(Number)
    .sort((a, b) => a - b);
}

/** Regels voor box 3 op basis van werkelijk rendement in een later jaar (data/vooruitblik/box3-<jaar>.yaml). */
export function laadBox3Werkelijk(jaar: number): Box3Werkelijk {
  const w = valideerBox3Werkelijk(
    lees(`vooruitblik/box3-${jaar}.yaml`),
    `data/vooruitblik/box3-${jaar}.yaml`,
  );
  if (w.jaar !== jaar)
    throw new Error(`data/vooruitblik/box3-${jaar}.yaml: jaar ${w.jaar} hoort ${jaar} te zijn.`);
  return w;
}

/** Gini-index per land van de Wereldbank, voor de wereldranglijst (data/vergelijking/gini-landen.yaml). */
export function laadGiniLanden(): GiniLanden {
  return valideerGiniLanden(lees("vergelijking/gini-landen.yaml"), "data/vergelijking/gini-landen.yaml");
}

/**
 * Pensioenregelingen om op te zoeken (data/pensioenregelingen/<jaar>.yaml, D-104). Is er voor dat jaar (nog) geen
 * bestand, dan `null`: de site toont dan alleen de schatting.
 */
export function laadPensioenregelingen(jaar: number): Pensioenregelingen | null {
  const relatief = `pensioenregelingen/${jaar}.yaml`;
  if (!existsSync(join(DATA_MAP, relatief))) return null;
  const r = valideerPensioenregelingen(lees(relatief), `data/${relatief}`);
  if (r.jaar !== jaar) throw new Error(`data/${relatief}: jaar ${r.jaar} hoort ${jaar} te zijn.`);
  return r;
}

export function laadChangelog(): Changelog {
  return valideerChangelog(lees("changelog.yaml"), "data/changelog.yaml");
}
