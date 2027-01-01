/*
 * Data voor de build (alleen server-side, in de frontmatter van .astro-bestanden). Leest en valideert de
 * YAML-bestanden via de engine; een fout in de data laat de build falen.
 */
import { MODEL_VERSIE } from "@box1lab/engine";
import {
  box3VooruitblikJaren,
  laadChangelog,
  laadGiniLanden,
  laadKalibratie,
  laadVerkiezing,
  laadVerkiezingen,
  laadLabKnoppen,
  laadParameters,
  laadPresets,
  laadVoorbeelden,
  parameterJaren,
} from "@box1lab/engine/node";

export const JAAR = 2027;
export const params = laadParameters(JAAR);
export const presets = laadPresets(params);
export const voorbeelden = laadVoorbeelden();
export const labKnoppen = laadLabKnoppen(params);
export const kalibratie = laadKalibratie(JAAR);
export const changelog = laadChangelog();
export const giniLanden = laadGiniLanden();
/** De nieuwste echte (niet fictieve) verkiezing of vergelijking van routes; voor het menu en de home. */
export const actueel =
  laadVerkiezingen()
    .map((id) => laadVerkiezing(id).verkiezing)
    .filter((v) => !v.fictief)
    .sort((a, b) => b.datum.localeCompare(a.datum))[0] ?? null;
/** Andere echte verkiezingen met partijen om te tonen (concepten alleen in een previewbuild); elk een tabblad (D-115). */
export const andereVerkiezingen = laadVerkiezingen()
  .map((id) => laadVerkiezing(id, import.meta.env.PUBLIC_VERKIEZINGEN_PREVIEW === "1"))
  .filter(({ verkiezing: v, partijen }) => !v.fictief && v.id !== actueel?.id && partijen.length > 0)
  .map(({ verkiezing }) => verkiezing);
/** Parameters van vorig jaar, als die er zijn: voor "Wat veranderde er?" op de pagina van het plan van dit jaar. */
export const vorigJaar = parameterJaren().includes(JAAR - 1) ? laadParameters(JAAR - 1) : null;
/** Parameters van volgend jaar, als die er al zijn (vaak eerst voorlopig): voor "Wat verandert er?". */
export const volgendJaar = parameterJaren().includes(JAAR + 1) ? laadParameters(JAAR + 1) : null;
/** Het nieuwste jaar met regels voor box 3 op werkelijk rendement: een eigen tabblad (fase 41). */
export const box3Vooruitblik = box3VooruitblikJaren().at(-1) ?? null;
export { MODEL_VERSIE };

export { pad } from "./pad.ts";
