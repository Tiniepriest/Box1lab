import type { Parameters } from "../parameters/schema.ts";
import { heffingVoorKortingen, tariefsaanpassing, type BeperkteAftrek } from "./box1.ts";
import { rolVan, type PersoonKenmerken } from "./heffingskortingen.ts";

/*
 * Splitsing van het inkomen tussen partners (alleen in scenario's; SGP en JA21, 2025; D-115). Partners tellen hun
 * belastbaar inkomen bij elkaar op en betalen ieder heffing over de helft. De heffingskortingen blijven op het eigen
 * inkomen gebaseerd.
 */

/**
 * Mogen (of moeten) deze partners splitsen? Bij "partnersMetKinderen" alleen met een minderjarig kind in huis. Of het
 * ook moet als het meer belasting geeft, zegt `splitsingVerplicht`.
 */
export function splitsingGeldt(
  partners: boolean,
  aantalPartners: number,
  kinderLeeftijden: readonly number[],
  p: Parameters,
): boolean {
  const s = p.box1.splitsing;
  if (s === "uit" || !partners || aantalPartners !== 2) return false;
  return s !== "partnersMetKinderen" || kinderLeeftijden.some((l) => l < p.zorg.volwassenVanaf);
}

/** Splitsen partners ook als het meer belasting geeft ("partnersVerplicht", D-118)? Anders alleen als het voordeel geeft. */
export function splitsingVerplicht(p: Parameters): boolean {
  return p.box1.splitsing === "partnersVerplicht";
}

export interface SplitsDeel {
  /** Belastbaar inkomen van deze persoon, na aftrekposten. */
  inkomen: number;
  /** Aftrekposten met een maximaal tarief (tariefsaanpassing), zie `tariefsaanpassing`. */
  posten: readonly BeperkteAftrek[];
  k: PersoonKenmerken;
}

/**
 * Hoeveel meer (positief) of minder (negatief) heffing vóór kortingen ieder betaalt als het inkomen gelijk verdeeld
 * wordt: de heffing over de helft van het totaal, min die over het eigen inkomen. De aftrekposten met een maximaal
 * tarief gaan ook voor de helft naar ieder, zodat de tariefsaanpassing over het gedeelde inkomen gaat.
 */
export function splitsingsVerschil(delen: readonly SplitsDeel[], p: Parameters): number[] {
  const n = delen.length;
  const deel = delen.reduce((s, d) => s + d.inkomen, 0) / n;
  const gedeeld = delen.flatMap((d) => d.posten.map((x) => ({ ...x, bedrag: x.bedrag / n })));
  return delen.map(({ inkomen, posten, k }) => {
    const rol = rolVan(k);
    const eigen =
      heffingVoorKortingen(inkomen, p, k.aow, rol) + tariefsaanpassing(inkomen, posten, p, k.aow, rol);
    const gesplitst =
      heffingVoorKortingen(deel, p, k.aow, rol) + tariefsaanpassing(deel, gedeeld, p, k.aow, rol);
    return gesplitst - eigen;
  });
}
