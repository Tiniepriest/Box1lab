import { describe, expect, it } from "vitest";
import {
  aandeelOnder,
  aandeelUitVerdeling,
  aowPerJaar,
  basisVanScenario,
  berekenHuishouden,
  codeerScenario,
  decodeerScenario,
  huishoudenUitInvoer,
  jaarbedrag,
  marginaleDrukVan,
  pasToe,
  renteUitHypotheek,
  valideerInvoer,
  type Invoer,
  verdeling,
} from "../src/index.ts";
import { laadLabKnoppen, laadParameters } from "../src/node/index.ts";

const p = laadParameters(2026);

/** Velden met een standaardwaarde in het schema. */
const STANDAARD = {
  dertiendeMaand: false,
  extraPerJaar: 0,
  pensioenpremiePerMaand: 0,
  urencriterium: true,
  starter: false,
};

const basisInvoer: Invoer = {
  personen: [
    {
      leeftijd: 40,
      soort: "loondienst",
      bedrag: 3000,
      periode: "maand",
      inclusiefVakantiegeld: false,
      ...STANDAARD,
    },
  ],
  kinderen: [],
  wonen: "huur",
  huurPerMaand: 800,
  zelfstandigeWoning: true,
  woz: 0,
  hypotheekrente: 0,
  vermogen: 0,
  beleggingen: 0,
  schulden: 0,
};

describe("invoerformulier", () => {
  it("maandloon zonder vakantiegeld wordt jaarloon met 8% vakantiegeld", () => {
    expect(jaarbedrag(basisInvoer.personen[0]!, p)).toBeCloseTo(3000 * 12 * 1.08, 6);
    expect(jaarbedrag({ ...basisInvoer.personen[0]!, inclusiefVakantiegeld: true, ...STANDAARD }, p)).toBe(
      36000,
    );
    expect(jaarbedrag({ ...basisInvoer.personen[0]!, periode: "jaar", bedrag: 40000 }, p)).toBe(40000);
  });

  it("een 13e maand of bonus telt mee bij loondienst, niet bij een uitkering", () => {
    const loon = { ...basisInvoer.personen[0]!, extraPerJaar: 2500 };
    expect(jaarbedrag(loon, p)).toBeCloseTo(3000 * 12 * 1.08 + 2500, 6);
    expect(jaarbedrag({ ...loon, periode: "jaar", bedrag: 40000 }, p)).toBe(42500);
    expect(jaarbedrag({ ...loon, soort: "werknemersverzekering" }, p)).toBeCloseTo(3000 * 12 * 1.08, 6);
  });

  it("een zzp'er krijgt geen vakantiegeld", () => {
    const zzp = { ...basisInvoer.personen[0]!, soort: "zzp" as const };
    expect(jaarbedrag(zzp, p)).toBe(36000);
  });

  it("een 13e maand is één maandbedrag extra, alleen bij loondienst per maand", () => {
    const loon = { ...basisInvoer.personen[0]!, extraPerJaar: 0 };
    const zonder = jaarbedrag(loon, p);
    expect(jaarbedrag({ ...loon, dertiendeMaand: true }, p)).toBeCloseTo(zonder + loon.bedrag, 6);
    expect(jaarbedrag({ ...loon, dertiendeMaand: true, periode: "jaar" }, p)).toBe(loon.bedrag);
    expect(jaarbedrag({ ...loon, dertiendeMaand: true, soort: "zzp" }, p)).toBe(loon.bedrag * 12);
  });
  it("oude invoer zonder dertiendeMaand blijft geldig", () => {
    const { dertiendeMaand: _d, ...oud } = valideerInvoer(basisInvoer).personen[0]!;
    expect(valideerInvoer({ ...basisInvoer, personen: [oud] }).personen[0]!.dertiendeMaand).toBe(false);
  });
  it("oude invoer zonder extraPerJaar blijft geldig", () => {
    const { extraPerJaar: _e, ...oud } = basisInvoer.personen[0]!;
    expect(valideerInvoer({ ...basisInvoer, personen: [oud] }).personen[0]!.extraPerJaar).toBe(0);
  });

  it("AOW plus pensioen: de AOW volgt uit de parameters", () => {
    const h = huishoudenUitInvoer(
      {
        ...basisInvoer,
        personen: [
          {
            leeftijd: 70,
            soort: "aow",
            bedrag: 9000,
            periode: "jaar",
            inclusiefVakantiegeld: true,
            ...STANDAARD,
          },
        ],
      },
      p,
    );
    expect(h.leden[0]!.uitkering).toBeCloseTo(aowPerJaar(p, false), 6);
    expect(h.leden[0]!.inkomen).toBeCloseTo(aowPerJaar(p, false) + 9000, 6);
  });

  it("koop: huur telt niet; huur: WOZ en rente tellen niet", () => {
    const koop = huishoudenUitInvoer({ ...basisInvoer, wonen: "koop", woz: 400000, hypotheekrente: 8000 }, p);
    expect(koop.huurPerMaand).toBe(0);
    expect(koop.woz).toBe(400000);
    const huur = huishoudenUitInvoer({ ...basisInvoer, woz: 400000, hypotheekrente: 8000 }, p);
    expect(huur.woz).toBe(0);
    expect(huur.hypotheekrente).toBe(0);
  });

  it("hypotheekrente die niet aftrekbaar is, telt niet; de WOZ-waarde wel (D-101)", () => {
    const koop = { ...basisInvoer, wonen: "koop" as const, woz: 400000, hypotheekrente: 8000 };
    expect(huishoudenUitInvoer({ ...koop, hypotheekrenteAftrekbaar: true }, p).hypotheekrente).toBe(8000);
    const zonder = huishoudenUitInvoer({ ...koop, hypotheekrenteAftrekbaar: false }, p);
    expect(zonder.hypotheekrente).toBe(0);
    expect(zonder.woz).toBe(400000);
  });

  it("kinderopvang en inkomen van meerderjarige kinderen", () => {
    const h = huishoudenUitInvoer(
      {
        ...basisInvoer,
        kinderen: [
          { leeftijd: 3, inkomen: 0, opvang: "dagopvang", urenPerMaand: 80, uurprijs: 11 },
          { leeftijd: 19, inkomen: 8000, opvang: "geen", urenPerMaand: 0, uurprijs: 0 },
        ],
      },
      p,
    );
    expect(h.kinderopvang).toEqual([{ soort: "dagopvang", urenPerMaand: 80, uurprijs: 11 }]);
    expect(h.kindInkomens).toEqual([0, 8000]);
  });

  it("valideert en weigert onzin", () => {
    expect(valideerInvoer(basisInvoer)).toEqual(basisInvoer);
    expect(() => valideerInvoer({ ...basisInvoer, wonen: "kasteel" })).toThrow(/wonen/);
  });

  it("rekent de hypotheekrente uit met de schuld en het rentepercentage", () => {
    // € 300.000 tegen 4% is € 12.000 per jaar, € 1.000 per maand.
    expect(renteUitHypotheek(300000, 4)).toBe(12000);
    expect(renteUitHypotheek(0, 4)).toBe(0);
  });
});

describe("scenariocode", () => {
  const w = [
    { parameter: "box1.vrijstelling", zet: 18000 },
    { parameter: "toeslagen.huurtoeslag.niveau", zet: 0 },
  ];
  it("heen en terug geeft dezelfde wijzigingen", () => {
    expect(decodeerScenario(codeerScenario(w), p)).toEqual(w);
    expect(decodeerScenario("#" + codeerScenario(w), p)).toEqual(w);
  });
  it("een code kan een basispad noemen; zonder blijft hij werken zoals eerst (D-121)", () => {
    const met = codeerScenario(w, "tweede-kamer-2025");
    expect(basisVanScenario(met)).toBe("tweede-kamer-2025");
    expect(basisVanScenario("#" + met)).toBe("tweede-kamer-2025");
    expect(decodeerScenario(met, p)).toEqual(w);
    expect(basisVanScenario(codeerScenario(w))).toBeNull();
    expect(basisVanScenario("!!!")).toBeNull();
    expect(codeerScenario(w)).toBe(codeerScenario(w, undefined));
  });
  it("de code bevat alleen tekens die veilig zijn in een link", () => {
    expect(codeerScenario(w)).toMatch(/^[A-Za-z0-9_-]+$/);
  });
  it("weigert een kapotte code en een onbekende parameter", () => {
    expect(() => decodeerScenario("!!!", p)).toThrow(/niet leesbaar/);
    expect(() => decodeerScenario(codeerScenario([{ parameter: "box1.bestaatNiet", zet: 1 }]), p)).toThrow(
      /bestaatNiet/,
    );
  });
});

describe("lab-knoppen", () => {
  it("alle knoppen wijzen naar een bestaande parameter van het juiste type", () => {
    const knoppen = laadLabKnoppen(p);
    expect(knoppen.groepen.length).toBeGreaterThan(3);
  });
});

describe("marginale druk en positie", () => {
  const h = huishoudenUitInvoer(basisInvoer, p);
  it("marginale druk van een werknemer zonder toeslagenafbouw ligt rond het schijftarief plus afbouw", () => {
    const m = marginaleDrukVan(h, p);
    expect(m).toBeGreaterThan(30);
    expect(m).toBeLessThan(100);
  });
  it("zonder belasting, toeslagen en pensioenpremie is de marginale druk nul", () => {
    const niets = pasToe(p, [
      { parameter: "pensioenpremie.werknemer", zet: 0 },
      { parameter: "box1.schijven", zet: [{ tot: null, tarief: 0 }] },
      { parameter: "toeslagen.huurtoeslag.niveau", zet: 0 },
      { parameter: "toeslagen.zorgtoeslag.niveau", zet: 0 },
    ]);
    expect(marginaleDrukVan(h, niets)).toBeCloseTo(0, 6);
    expect(berekenHuishouden(h, niets).belasting).toBe(0);
  });
  it("een compacte verdeling geeft hetzelfde aandeel, tot op 1/n", () => {
    // Vaste pseudo-willekeurige getallen, met veel gelijke waarden (zoals bij de bijstand).
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const waarden = Array.from({ length: 5000 }, () => (r() < 0.1 ? 15000 : Math.round(5000 + r() * 60000)));
    const gewichten = waarden.map(() => 0.5 + r() * 3);
    const grenzen = verdeling(waarden, gewichten, 1000);
    expect(grenzen).toHaveLength(999);
    for (const x of [0, 4000, 14999, 15000, 15001, 30000, 64999, 70000]) {
      expect(
        Math.abs(aandeelUitVerdeling(x, grenzen) - aandeelOnder(x, waarden, gewichten)),
      ).toBeLessThanOrEqual(1 / 1000 + 1e-9);
    }
  });
  it("aandeelOnder telt gewichten", () => {
    expect(aandeelOnder(5, [1, 4, 6, 10], [1, 1, 1, 1])).toBe(0.5);
    expect(aandeelOnder(5, [1, 4, 6, 10], [3, 1, 0, 0])).toBe(1);
  });
});
