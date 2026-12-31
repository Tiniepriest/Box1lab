import type { Parameters } from "../parameters/schema.ts";

/** Welk deel van het bedrag overblijft: alles tot `van`, in een rechte lijn naar niets bij `tot`. */
function overgebleven(inkomen: number, a: { van: number; tot: number }): number {
  if (inkomen <= a.van) return 1;
  if (inkomen >= a.tot) return 0;
  return (a.tot - inkomen) / (a.tot - a.van);
}

/**
 * Het inkomen waarop de huishoudtoelage afloopt: het netto-inkomen van het huishouden (zonder de toelage zelf), plus
 * het inkomen uit box 3, plus `wozPercentage` van de WOZ-waarde van een koophuis.
 */
export function toelageInkomen(netto: number, box3Inkomen: number, woz: number, p: Parameters): number {
  return netto + box3Inkomen + (p.huishoudtoelage.wozPercentage / 100) * woz;
}

/**
 * Huishoudtoelage per jaar (alleen in scenario's; JA21, 2025; D-115): een bedrag per volwassene (AOW'ers apart) en per
 * kind, hoger voor wie geen partner heeft. Elk bedrag loopt af met het inkomen, met een eigen afbouw voor volwassenen,
 * AOW'ers en kinderen, en voor alleenstaanden en partners.
 *
 * @param inkomen zie `toelageInkomen`
 * @param aow per volwassene (de partners): heeft de AOW-leeftijd
 */
export function huishoudtoelage(
  inkomen: number,
  aow: readonly boolean[],
  kinderLeeftijden: readonly number[],
  partners: boolean,
  p: Parameters,
): number {
  const t = p.huishoudtoelage;
  const soort = partners ? "partners" : "alleenstaand";
  const volwassenen = aow.reduce((s, a) => {
    const groep = a ? "aow" : "volwassene";
    return s + t[groep][soort] * overgebleven(inkomen, t.afbouw[groep][soort]);
  }, 0);
  const kinderen = kinderLeeftijden.reduce(
    (s, l) => s + (t.kinderen.find((g) => l < g.totLeeftijd)?.bedrag ?? 0),
    0,
  );
  return volwassenen + kinderen * overgebleven(inkomen, t.afbouw.kinderen[soort]);
}
