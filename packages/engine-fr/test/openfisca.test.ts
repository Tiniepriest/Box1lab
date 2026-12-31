import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { calculer, foyerSchema } from "../src/index.ts";
import { DATA_FR, laadParametres } from "../src/node/index.ts";

/* Vergelijking met OpenFisca-France: negen vaste en 200 willekeurige huishoudens (scripts/fr/README.md). */

const p = laadParametres(2027);
const data = JSON.parse(readFileSync(join(DATA_FR, "testgevallen/openfisca-2027.json"), "utf8")) as {
  gevallen: { naam: string; foyer: unknown; verwacht: Record<string, number> }[];
};
/**
 * Grootste verschil, euro per jaar. Alles binnen € 1; alleen de prime d'activité krijgt meer ruimte, omdat OpenFisca
 * in januari tot en met maart ook naar maanden van 2026 kijkt.
 */
const marge = (post: string) => (post === "primeActivite" ? 12 : 1);

describe("zelfde uitkomst als OpenFisca", () => {
  it("heeft 209 gevallen", () => expect(data.gevallen).toHaveLength(209));
  for (const g of data.gevallen) {
    it(g.naam, () => {
      const r = calculer(foyerSchema.parse(g.foyer), p);
      const wij: Record<string, number> = {
        net: r.netAvantImpot,
        impot: r.impot.impot,
        ...r.prestations,
      };
      expect(r.impot.parts).toBe(g.verwacht.parts);
      for (const [k, v] of Object.entries(g.verwacht)) {
        if (k !== "parts") expect(Math.abs(wij[k]! - v), `${k}: ${wij[k]} tegen ${v}`).toBeLessThan(marge(k));
      }
    });
  }
});
