import type { Parameters } from "../parameters/schema.ts";

/**
 * Verzilverbare heffingskorting per huishouden per jaar: een vast bedrag dat de overheid ook uitbetaalt als er te weinig
 * belasting is om het van af te trekken. Bestaat niet in de huidige wet; verschillende partijen stelden het in 2025 voor.
 */
export function verzilverbareKorting(
  volwassenen: number,
  kinderLeeftijden: readonly number[],
  partners: boolean,
  p: Parameters,
): number {
  const v = p.verzilverbareKorting;
  const minderjarig = kinderLeeftijden.filter((l) => l < p.zorg.volwassenVanaf);
  const kinderen = minderjarig.reduce(
    (s, l) => s + (v.perKind.find((g) => l < g.totLeeftijd)?.bedrag ?? 0),
    0,
  );
  const ouder = !partners && minderjarig.length > 0 ? v.alleenstaandeOuder : 0;
  return v.perHuishouden + volwassenen * v.perVolwassene + ouder + kinderen;
}
