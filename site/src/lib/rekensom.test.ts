import { berekenHuishouden, huishoudenUitInvoer, overVanInkomen, type Invoer } from "@box1lab/engine";
import { laadParameters } from "@box1lab/engine/node";
import { describe, expect, it } from "vitest";
import { rekensom } from "./rekensom.ts";

const p = laadParameters(2026);

const persoon = {
  leeftijd: 35,
  soort: "loondienst" as const,
  bedrag: 3000,
  periode: "maand" as const,
  inclusiefVakantiegeld: false,
  dertiendeMaand: true,
  extraPerJaar: 1000,
  pensioenpremiePerMaand: 150,
  urencriterium: true,
  starter: false,
};

const basis: Invoer = {
  personen: [persoon],
  kinderen: [],
  wonen: "huur",
  huurPerMaand: 0,
  zelfstandigeWoning: true,
  woz: 0,
  hypotheekrente: 0,
  vermogen: 0,
  beleggingen: 0,
  schulden: 0,
};

const gevallen: [string, Invoer][] = [
  ["loon met pensioenpremie", basis],
  [
    "laag loon met kinderen en huurtoeslag",
    {
      ...basis,
      personen: [
        { ...persoon, bedrag: 1900, pensioenpremiePerMaand: 0, dertiendeMaand: false, extraPerJaar: 0 },
      ],
      kinderen: [
        { leeftijd: 4, inkomen: 0, opvang: "geen" as const, urenPerMaand: 0, uurprijs: 0 },
        { leeftijd: 9, inkomen: 0, opvang: "geen" as const, urenPerMaand: 0, uurprijs: 0 },
      ],
      huurPerMaand: 800,
    },
  ],
  [
    "koopwoning en vermogen",
    { ...basis, wonen: "koop", woz: 400000, hypotheekrente: 9000, vermogen: 150000 },
  ],
  ["geen inkomen", { ...basis, personen: [{ ...persoon, soort: "geen", bedrag: 0 }], huurPerMaand: 700 }],
];

describe("rekensom (D-113)", () => {
  for (const [naam, invoer] of gevallen) {
    it(`${naam}: de afgeronde termen tellen op tot de uitkomst`, () => {
      const r = berekenHuishouden(huishoudenUitInvoer(invoer, p), p);
      for (const deler of [1, 12] as const) {
        const { termen, uitkomst } = rekensom(r, deler, false);
        expect(uitkomst).toBe(Math.round(overVanInkomen(r) / deler));
        expect(termen.reduce((s, t) => s + t.waarde, 0)).toBe(uitkomst);
        expect(termen[0]!.label).toBe("Bruto");
      }
    });
  }

  it("alleen bijstand: de netto bijstand als eerste term, zonder belasting", () => {
    const invoer: Invoer = {
      ...basis,
      personen: [{ ...persoon, soort: "bijstand", bedrag: 0 }],
      huurPerMaand: 700,
    };
    const r = berekenHuishouden(huishoudenUitInvoer(invoer, p), p);
    const { termen, uitkomst } = rekensom(r, 12, true);
    expect(termen[0]!.label).toBe("Bijstand");
    expect(termen.some((t) => t.label === "Belasting")).toBe(false);
    expect(termen.reduce((s, t) => s + t.waarde, 0)).toBe(uitkomst);
  });
});
