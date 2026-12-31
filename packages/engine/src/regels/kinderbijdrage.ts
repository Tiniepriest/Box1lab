import type { Parameters } from "../parameters/schema.ts";

/**
 * Kinderbijdrage per jaar (alleen in scenario's; SGP, 2025; D-115). Per kind een vast deel en een variabel deel. Het
 * variabele deel loopt per kind af boven het drempelinkomen van het huishouden en vervalt vanaf de vermogensgrens; het
 * vaste deel blijft altijd. Een alleenstaande ouder krijgt het totaal maal `factorAlleenstaandeOuder`. Daarbovenop een
 * vast bedrag voor kinderen van een bepaalde leeftijd (`extra`).
 *
 * @param inkomen verzamelinkomen van het huishouden (het toetsingsinkomen)
 */
export function kinderbijdrage(
  inkomen: number,
  kinderLeeftijden: readonly number[],
  partners: boolean,
  vermogen: number,
  p: Parameters,
): number {
  const kb = p.kinderbijdrage;
  const boven = Math.max(0, inkomen - kb.drempelinkomen);
  const variabel = vermogen < kb.vermogensgrens;
  let totaal = 0;
  let kinderen = 0;
  for (const leeftijd of kinderLeeftijden) {
    const groep = kb.perKind.find((g) => leeftijd < g.totLeeftijd);
    if (!groep) continue;
    kinderen++;
    totaal += groep.vast + (variabel ? Math.max(0, groep.variabel - (groep.afbouw / 100) * boven) : 0);
  }
  if (!partners && kinderen > 0) totaal *= kb.factorAlleenstaandeOuder;
  const extra = kinderLeeftijden.reduce(
    (s, l) => s + (kb.extra.find((e) => e.leeftijd === l)?.bedrag ?? 0),
    0,
  );
  return totaal + extra;
}
