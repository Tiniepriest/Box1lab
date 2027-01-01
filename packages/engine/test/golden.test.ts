import { describe, expect, it } from "vitest";
import { berekenGolden } from "./golden/bereken.ts";
import golden2026 from "./golden/engine-2026.json";
import golden2027 from "./golden/engine-2027.json";

/*
 * Golden tests (HANDOFF §5.3): de engine moet dezelfde kerncijfers geven als in golden/engine-<jaar>.json, voor
 * het jaar van de site en het jaar ervoor (daar rekent de verkiezing van 2025 mee, D-125).
 * Faalt deze test na een bewuste wijziging? Draai `npm run golden` (en `npm run golden -- 2026`) en verklaar het
 * verschil in de pull request en in docs/DECISIONS.md.
 */

describe.each([
  [2026, golden2026],
  [2027, golden2027],
] as const)("golden %i", (jaar, opgeslagen) => {
  const nu = berekenGolden(jaar);

  it("kalibratie", () => {
    expect(nu.kalibratie).toEqual(opgeslagen.kalibratie);
  });

  it.each(opgeslagen.scenarios.map((s) => [s.id, s] as const))("scenario %s", (id, verwacht) => {
    expect(nu.scenarios.find((s) => s.id === id)).toEqual(verwacht);
  });

  it("alle presets staan in het golden-bestand", () => {
    expect(nu.scenarios.map((s) => s.id)).toEqual(opgeslagen.scenarios.map((s) => s.id));
  });

  it.each(opgeslagen.voorbeelden.map((v) => [v.id, v] as const))("voorbeeldhuishouden %s", (id, verwacht) => {
    expect(nu.voorbeelden.find((v) => v.id === id)).toEqual(verwacht);
  });

  it("oplosser", () => {
    expect(nu.oplosser).toEqual(opgeslagen.oplosser);
  });
});
