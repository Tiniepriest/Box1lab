import { describe, expect, it } from "vitest";
import {
  heffingVoorKortingen,
  heffingskortingen,
  leesParameter,
  pasToe,
  staffelWaarde,
  valideerParameters,
  valideerPreset,
  verschil,
  zorgtoeslag,
} from "../src/index.ts";
import { laadParameters, laadPresets, parameterJaren } from "../src/node/index.ts";

const params = laadParameters(2026);

describe("parameterbestand", () => {
  it("2026 is geldig", () => {
    expect(params.jaar).toBe(2026);
  });

  it("elke sectie heeft een bron", () => {
    const zonderBron: string[] = [];
    const loop = (o: unknown, pad: string) => {
      if (typeof o !== "object" || o === null || Array.isArray(o)) return;
      const r = o as Record<string, unknown>;
      const heeftWaarden = Object.values(r).some((v) => typeof v === "number" || Array.isArray(v));
      if (heeftWaarden && pad && !("bron" in r) && !pad.includes(".")) zonderBron.push(pad);
      for (const [k, v] of Object.entries(r)) loop(v, pad ? `${pad}.${k}` : k);
    };
    loop(params, "");
    expect(zonderBron).toEqual([]);
  });

  it("de AOW-kortingen horen bij de AOW-verlaging van hetzelfde jaar (D-118)", () => {
    expect(parameterJaren().length).toBeGreaterThan(1);
    for (const jaar of parameterJaren()) {
      const pj = laadParameters(jaar);
      expect(pj.heffingskortingen.aowGrondslag.aowVerlaging).toBe(pj.box1.aowVerlagingEersteSchijf);
      expect(pj.heffingskortingen.aowGrondslag.tarief).toBe(pj.box1.schijven[0]!.tarief);
    }
  });

  it("geeft een leesbare fout bij een tikfout in een sleutel", () => {
    const fout = structuredClone(params) as unknown as Record<string, Record<string, unknown>>;
    fout.box1!.vrijstellig = 0;
    expect(() => valideerParameters(fout, "test.yaml")).toThrow(/test\.yaml: box1.*vrijstellig/);
  });

  it("weigert schijven die niet oplopen", () => {
    const fout = structuredClone(params);
    fout.box1.schijven = [
      { tot: 50000, tarief: 30 },
      { tot: 40000, tarief: 40 },
      { tot: null, tarief: 50 },
    ];
    expect(() => valideerParameters(fout)).toThrow(/lopen op/);
  });

  it("weigert een staffel die niet bij 0 begint", () => {
    const fout = structuredClone(params);
    fout.heffingskortingen.arbeid.staffel = [{ vanaf: 100, bedrag: 0, tarief: 1 }];
    expect(() => valideerParameters(fout)).toThrow(/vanaf: 0/);
  });
});

describe("staffel", () => {
  const ahk = params.heffingskortingen.algemeen.staffel;
  it("is vlak tot de afbouwgrens", () => {
    expect(staffelWaarde(ahk, 0)).toBe(3115);
    expect(staffelWaarde(ahk, 29735)).toBe(3115);
  });
  it("bouwt af en wordt nooit negatief", () => {
    expect(staffelWaarde(ahk, 29736 + 1000)).toBeCloseTo(3115 - 63.98, 6);
    expect(staffelWaarde(ahk, 1e6)).toBe(0);
  });
  it("respecteert het maximum", () => {
    const c = params.heffingskortingen.combinatie;
    expect(staffelWaarde(c.staffel, 1e6, c.maximum)).toBe(3032);
    expect(staffelWaarde(c.staffel, 5000, c.maximum)).toBe(0);
  });
});

describe("wijzigingen", () => {
  it("zet, plus en maal", () => {
    const p = pasToe(params, [
      { parameter: "box1.vrijstelling", zet: 10000 },
      { parameter: "toeslagen.zorgtoeslag.drempelinkomen", plus: 1000 },
      { parameter: "box1.schijven.2.tarief", maal: 2 },
    ]);
    expect(p.box1.vrijstelling).toBe(10000);
    expect(p.toeslagen.zorgtoeslag.drempelinkomen).toBe(30736);
    expect(p.box1.schijven[2]!.tarief).toBe(99);
  });

  it("verandert het origineel niet", () => {
    pasToe(params, [{ parameter: "box1.vrijstelling", zet: 10000 }]);
    expect(params.box1.vrijstelling).toBe(0);
  });

  it("geen wijzigingen geeft hetzelfde object terug", () => {
    expect(pasToe(params, [])).toBe(params);
  });

  it("onbekende parameter geeft een leesbare fout", () => {
    expect(() => pasToe(params, [{ parameter: "box1.vrijstellig", zet: 1 }])).toThrow(
      /Onbekende parameter 'box1.vrijstellig'/,
    );
  });

  it("plus op iets wat geen getal is geeft een fout", () => {
    expect(() => pasToe(params, [{ parameter: "box1.schijven", plus: 1 }])).toThrow(/geen getal/);
  });

  it("een ongeldige uitkomst wordt geweigerd", () => {
    expect(() => pasToe(params, [{ parameter: "box1.vrijstelling", zet: -5 }])).toThrow(/vrijstelling/);
  });

  it("verschil is het omgekeerde van pasToe", () => {
    const w = [
      { parameter: "box1.vrijstelling", zet: 18000 },
      { parameter: "box1.schijven", zet: [{ tot: null, tarief: 40 }] },
      { parameter: "toeslagen.huurtoeslag.niveau", zet: 0 },
    ];
    const p = pasToe(params, w);
    const d = verschil(params, p);
    expect(d).toEqual(w);
    expect(pasToe(params, d)).toEqual(p);
  });

  it("leesParameter", () => {
    expect(leesParameter(params, "box1.schijven.0.tot")).toBe(38883);
  });
});

describe("presets", () => {
  it("alle presets zijn geldig en beginnen met het huidige stelsel", () => {
    const presets = laadPresets(params);
    expect(presets.length).toBeGreaterThanOrEqual(6);
    expect(presets[0]!.id).toBe("huidig");
  });

  it("een preset met een onbekende parameter wordt geweigerd", () => {
    expect(() =>
      valideerPreset(
        {
          id: "x",
          naam: "X",
          omschrijving: "x",
          wijzigingen: [{ parameter: "toeslagen.huursubsidie.niveau", zet: 0 }],
        },
        params,
      ),
    ).toThrow(/onbekende parameter 'toeslagen.huursubsidie.niveau'/);
  });
});

describe("parameters 2027 (voorlopig)", () => {
  const p27 = laadParameters(2027);
  it("is voorlopig, met toelichting", () => {
    expect(p27.status).toBe("voorlopig");
    expect(p27.toelichting).toMatch(/Belastingplan 2027/);
    expect(laadParameters(2026).status).toBe("definitief");
  });
  it("tarieven volgens het Belastingplan 2027 zoals aangenomen door de Tweede Kamer (D-083)", () => {
    // Vierde nota van wijziging met de amendementen 42 en 80: eerste schijf 35,84% tot € 39.337; tweede 38,02% tot
    // € 80.819.
    expect(heffingVoorKortingen(39337, p27, false)).toBeCloseTo(39337 * 0.3584, 2);
    expect(heffingVoorKortingen(80819, p27, false)).toBeCloseTo(39337 * 0.3584 + (80819 - 39337) * 0.3802, 2);
    // AOW'ers: zonder AOW-premie van 17,90%.
    expect(heffingVoorKortingen(39337, p27, true)).toBeCloseTo(39337 * 0.1794, 2);
    // Het maximale aftrektarief beweegt mee met de tweede schijf.
    expect(p27.eigenWoning.aftrekMaxTarief).toBe(p27.box1.schijven[1]!.tarief);
  });
  it("de algemene heffingskorting is nul bij het aanvangspunt van het toptarief", () => {
    const k = { werkt: false, aow: false, alleenstaand: true, combinatiekorting: false };
    expect(heffingskortingen(80819, 0, p27, k).algemeen).toBeLessThan(5);
    expect(heffingskortingen(80819, 0, p27, { ...k, aow: true }).algemeen).toBeLessThan(5);
  });
  it("arbeidskorting: de knikken sluiten op elkaar aan (amendement 42: € 17 extra)", () => {
    const s = p27.heffingskortingen.arbeid.staffel;
    for (let i = 1; i < s.length; i++) {
      const vorig = s[i - 1]!;
      const eind = vorig.bedrag + (vorig.tarief / 100) * (s[i]!.vanaf - vorig.vanaf);
      expect(Math.abs(eind - s[i]!.bedrag)).toBeLessThan(1);
    }
    expect(s[3]!.bedrag).toBe(5791);
  });
  it("officiële bedragen van de Belastingdienst (Fiscale informatie 2027, D-103)", () => {
    const k = p27.heffingskortingen;
    expect(k.algemeen.staffel[0]!.bedrag).toBe(3164);
    expect(k.algemeen.staffelAow[0]!.bedrag).toBe(1585);
    expect(k.arbeid.staffel.map((x) => x.vanaf)).toEqual([0, 12438, 26865, 47784]);
    expect(k.combinatie.maximum).toBe(2927);
    expect(k.combinatie.maximumAow).toBe(1466);
    expect(p27.eigenWoning.hillenAftrek).toBe(67.067);
    expect(p27.eigenWoning.forfait.villataks.vanaf).toBe(1370000);
    expect(p27.box3.heffingsvrijVermogen).toBe(60098);
  });
  it("maximale zorgtoeslag met de standaardpremie 2027: € 140 en € 270 per maand, zoals de Belastingdienst (D-103)", () => {
    expect(Math.floor(zorgtoeslag(0, false, 0, p27) / 12)).toBe(140);
    expect(Math.floor(zorgtoeslag(0, true, 0, p27) / 12)).toBe(270);
    // Boven het maximale toetsingsinkomen zou de zorgtoeslag onder € 24 per jaar komen.
    const z = p27.toeslagen.zorgtoeslag;
    expect(zorgtoeslag(z.maxToetsingsinkomen.alleenstaand, false, 0, p27)).toBeCloseTo(24, 0);
    expect(zorgtoeslag(z.maxToetsingsinkomen.partners, true, 0, p27)).toBeCloseTo(24, 0);
  });
  it("ramingen staan als raming in de bron", () => {
    for (const bron of [p27.toeslagen.huurtoeslag.bron, p27.kinderbijslag.bron, p27.lijfrente.bron]) {
      expect(bron).toMatch(/Raming:/);
    }
  });
  it("officieel sinds 1 januari 2027: kindgebonden budget, vermogensgrens bijstand, kinderbijslag per 1 januari (D-123)", () => {
    for (const bron of [p27.toeslagen.kindgebondenBudget.bron, p27.bijstand.bron]) {
      expect(bron).not.toMatch(/Raming:|TODO/);
    }
    const k = p27.toeslagen.kindgebondenBudget;
    expect([k.perKind, k.verhogingKind12tot16, k.verhogingKind16en17, k.alleenstaandeOuderkop]).toEqual([
      2716, 743, 990, 3505,
    ]);
    expect(p27.bijstand.vermogensgrens).toEqual({ alleenstaand: 8265, gezin: 16530 });
    expect(p27.kinderbijslag.perKwartaal.map((r) => r.eersteHalfjaar)).toEqual([304.88, 370.21, 435.54]);
    expect(p27.lijfrente.franchise).toBe(19892);
  });
  it("officieel sinds december 2026: zorgtoeslag, AOW, kinderopvangtoeslag (D-107)", () => {
    for (const bron of [
      p27.toeslagen.zorgtoeslag.bron,
      p27.toeslagen.kinderopvangtoeslag.bron,
      p27.uitkeringen.bron,
    ]) {
      expect(bron).not.toMatch(/Raming:|TODO/);
    }
    expect(p27.uitkeringen.aow.alleenstaand.perMaandEersteHalfjaar).toBe(1697.79);
    expect(p27.bijstand.alleenstaand.eersteHalfjaar).toBe(1448.05);
    const kot = p27.toeslagen.kinderopvangtoeslag.tabel;
    expect(kot.length).toBe(69);
    expect(kot.at(-1)).toEqual({ vanaf: 243877, eersteKind: 39.1, volgendKind: 69.7 });
  });
});
