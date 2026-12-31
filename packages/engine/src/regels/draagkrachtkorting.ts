import type { Parameters } from "../parameters/schema.ts";

/**
 * Draagkrachtkorting per huishouden per jaar (alleen in scenario's; SGP, 2025; D-115), vóór de grens van de te
 * betalen belasting: het bedrag loopt af tussen `afbouwVanaf` en `afbouwTot` en blijft daarna gelijk. AOW'ers hebben
 * een eigen bedrag en afbouw; is een deel van de volwassenen AOW'er, dan telt dat deel van de AOW-regeling mee (bij
 * een paar met één AOW'er het gemiddelde).
 *
 * @param inkomen verzamelinkomen van het huishouden (het toetsingsinkomen)
 * @param aowDeel deel van de volwassenen met de AOW-leeftijd, van 0 tot 1
 * @param bijstand iemand in het huishouden heeft bijstand
 */
export function draagkrachtkorting(
  inkomen: number,
  partners: boolean,
  aowDeel: number,
  bijstand: boolean,
  p: Parameters,
): number {
  const d = p.draagkrachtkorting;
  if (bijstand && !d.metBijstand) return 0;
  const soort = partners ? "partners" : "alleenstaand";
  const afbouwbaar = Math.max(0, Math.min(inkomen, d.afbouwTot) - d.afbouwVanaf);
  const gewoon = Math.max(0, d.bedrag[soort] - (d.afbouw / 100) * afbouwbaar);
  const aow = Math.max(0, d.bedragAow[soort] - (d.afbouwAow / 100) * afbouwbaar);
  return (1 - aowDeel) * gewoon + aowDeel * aow;
}
