import { describe, expect, it } from "vitest";
import {
  alsWijzigingen,
  berekenHuishouden,
  effectVoorHuishouden,
  maakBasis,
  maakHuishouden,
  pasToe,
  partijWijzigingen,
  simuleer,
  valideerPartij,
} from "../src/index.ts";
import { laadKalibratie, laadParameters, laadPopulatie, laadVerkiezing } from "../src/node/index.ts";

const p = laadParameters(2026);

describe("verkiezingsmodule", () => {
  it("de voorbeeldverkiezing toont alleen gepubliceerde partijen, alfabetisch", () => {
    const { verkiezing, partijen } = laadVerkiezing("voorbeeld");
    expect(verkiezing.fictief).toBe(true);
    expect(partijen.map((x) => x.naam)).toEqual(["Partij A", "Partij B"]);
  });

  it("in de previewmodus komen ook concepten mee", () => {
    expect(laadVerkiezing("voorbeeld", true).partijen.map((x) => x.id)).toContain("partij-c");
  });

  it("zet maatregelen om in wijzigingen", () => {
    const basis = {
      id: "m",
      omschrijving: "x",
      categorie: "belasting" as const,
      parameter: "box1.vrijstelling",
      bron: { document: "programma", pagina: 1 },
      zekerheid: "hoog" as const,
    };
    expect(alsWijzigingen({ ...basis, wijziging: { type: "plus", waarde: 5 } })).toEqual([
      { parameter: "box1.vrijstelling", plus: 5 },
    ]);
    expect(alsWijzigingen({ ...basis, wijziging: { type: "factor", waarde: 2 } })).toEqual([
      { parameter: "box1.vrijstelling", maal: 2 },
    ]);
    expect(alsWijzigingen({ ...basis, wijziging: { type: "zet", waarde: 9 } })).toEqual([
      { parameter: "box1.vrijstelling", zet: 9 },
    ]);
    const { parameter: _p, ...zonder } = basis;
    expect(
      alsWijzigingen({
        ...zonder,
        wijzigingen: [
          { parameter: "box1.vrijstelling", wijziging: { type: "plus", waarde: 1 } },
          { parameter: "box1.aowVerlagingEersteSchijf", wijziging: { type: "zet", waarde: 0 } },
        ],
      }),
    ).toHaveLength(2);
  });

  it("de effecten per maatregel tellen op tot het totaal", () => {
    const [a] = laadVerkiezing("voorbeeld").partijen;
    const h = maakHuishouden(
      {
        inkomen1: 45000,
        soort1: "werk",
        soort2: "werk",
        inkomen2: 25000,
        kinderLeeftijden: [4],
        huurPerMaand: 900,
        hypotheekrente: 0,
        woz: 0,
        kinderopvangKosten: 0,
      },
      p,
    );
    const e = effectVoorHuishouden(h, p, a!);
    const som = e.perMaatregel.reduce((s, m) => s + m.effect, 0);
    expect(som).toBeCloseTo(e.totaal, 6);
    const direct =
      berekenHuishouden(h, pasToe(p, partijWijzigingen(a!)), p).besteedbaar -
      berekenHuishouden(h, p).besteedbaar;
    expect(e.totaal).toBeCloseTo(direct, 6);
  });

  it("weigert een partij zonder paginanummer", () => {
    expect(() =>
      valideerPartij(
        {
          id: "x",
          naam: "X",
          programma: { titel: "x", url: "https://example.org/x", geraadpleegd: "2026-01-01" },
          status: "concept",
          maatregelen: [
            {
              id: "a",
              omschrijving: "x",
              categorie: "belasting",
              parameter: "box1.vrijstelling",
              wijziging: { type: "zet", waarde: 1000 },
              bron: { document: "programma" },
              zekerheid: "hoog",
            },
          ],
        },
        p,
      ),
    ).toThrow(/pagina/);
  });
});

describe("Tweede Kamerverkiezing 2025 (D-115)", () => {
  const { partijen, params } = laadVerkiezing("tweede-kamer-2025", true);
  const partij = (id: string) => partijen.find((x) => x.id === id)!;
  const gezin = (kinderen: number[], partner = true) =>
    maakHuishouden(
      {
        inkomen1: 40000,
        soort1: "werk",
        soort2: partner ? "geen" : null,
        inkomen2: 0,
        kinderLeeftijden: kinderen,
        huurPerMaand: 0,
        hypotheekrente: 0,
        woz: 0,
        kinderopvangKosten: 0,
      },
      params,
    );
  const effect = (id: string, maatregel: string, h = gezin([])) =>
    effectVoorHuishouden(h, params, {
      ...partij(id),
      maatregelen: partij(id).maatregelen.filter((m) => m.id === maatregel),
    }).totaal;

  it("staat op concept en verschijnt dus niet op de gewone site", () => {
    expect(laadVerkiezing("tweede-kamer-2025").partijen).toEqual([]);
    expect(partijen.map((x) => x.naam)).toEqual([
      "BBB",
      "CDA",
      "ChristenUnie",
      "D66",
      "GroenLinks-PvdA",
      "NSC",
      "VVD",
    ]);
  });

  it("het basispad heeft de tarieven die het CPB noemt", () => {
    expect(params.box1.schijven.map((s) => s.tarief)).toEqual([35.36, 37.44, 49.5]);
  });

  it("D66: € 1.200 per volwassene, ook zonder belasting", () => {
    expect(effect("d66", "verzilverbare-korting")).toBeCloseTo(2400, 6);
    expect(effect("d66", "verzilverbare-korting", gezin([], false))).toBeCloseTo(1200, 6);
  });

  it("GroenLinks-PvdA: basiskorting per huishouden, alleenstaande ouder en leeftijd van het kind", () => {
    expect(effect("groenlinks-pvda", "basiskorting", gezin([5, 6, 12]))).toBeCloseTo(
      2320 + 3840 + 4080 + 4320,
      6,
    );
    expect(effect("groenlinks-pvda", "basiskorting", gezin([17], false))).toBeCloseTo(2320 + 2400 + 4320, 6);
    expect(effect("groenlinks-pvda", "basiskorting", gezin([18]))).toBeCloseTo(2320, 6);
  });

  it("GroenLinks-PvdA: de lagere zorgpremie telt mee", () => {
    expect(effect("groenlinks-pvda", "zorgpremie")).toBeCloseTo(2 * (2250 - 600), 6);
  });

  it("VVD: 2,62 procentpunt lager tarief in de eerste schijf", () => {
    const loon = gezin([], false).leden[0]!.inkomen;
    expect(effect("vvd", "eerste-schijf", gezin([], false))).toBeLessThanOrEqual(0.0262 * loon);
    expect(effect("vvd", "eerste-schijf", gezin([], false))).toBeGreaterThan(900);
  });

  it("VVD: het vierde kind telt niet meer mee", () => {
    const drie = effect("vvd", "drie-kinderen", gezin([4, 6, 8]));
    const vier = effect("vvd", "drie-kinderen", gezin([4, 6, 8, 10]));
    expect(drie).toBeCloseTo(0, 6);
    expect(vier).toBeLessThan(-1000);
  });

  it("D66: de werkendenaftrek begint pas bij vier dagen minimumloon", () => {
    const h = (inkomen1: number) => ({
      ...gezin([], false),
      leden: [{ ...gezin([], false).leden[0]!, inkomen: inkomen1 }],
    });
    expect(effect("d66", "werkendenaftrek", h(23000))).toBeCloseTo(0, 6);
    expect(effect("d66", "werkendenaftrek", h(36000))).toBeGreaterThan(500);
  });

  it("D66: de ouderkop geldt per kind", () => {
    const h = (k: number[]) => ({
      ...gezin(k, false),
      leden: [{ ...gezin([], false).leden[0]!, inkomen: 20000 }],
    });
    const zonder = { ...params, kinderbijslag: { ...params.kinderbijslag, niveau: 0 } };
    const kr = partij("d66").maatregelen.filter((m) => m.id === "kindregeling");
    const p2 = pasToe(zonder, partijWijzigingen({ ...partij("d66"), maatregelen: kr }));
    expect(berekenHuishouden(h([4]), p2).kgb).toBeCloseTo(4710 + 5930, 6);
    expect(berekenHuishouden(h([4, 6]), p2).kgb).toBeCloseTo(2 * (4710 + 5930), 6);
  });

  it("ChristenUnie: € 5.000 alleen, € 7.500 samen, € 4.500 per kind", () => {
    expect(effect("christenunie", "basiskorting", gezin([], false))).toBeCloseTo(5000, 6);
    expect(effect("christenunie", "basiskorting")).toBeCloseTo(7500, 6);
    expect(effect("christenunie", "kinderkorting", gezin([3, 9]))).toBeCloseTo(9000, 6);
  });

  it("CDA: korting en schijven kosten samen ongeveer wat het CPB noemt", { timeout: 20000 }, () => {
    // Voor de bevolking met de volle arbeidskorting pas vanaf € 43.500: dan kost die evenveel als bij het CPB.
    const basis = maakBasis(params, laadPopulatie(2026).huishoudens, laadKalibratie(2026));
    const maatregelen = partij("cda").maatregelen.filter((m) => /kortingen|vier-schijven/.test(m.id));
    const staffel = (max: number) => [
      { vanaf: 0, bedrag: 0, tarief: (100 * max) / 43500 },
      { vanaf: 43500, bedrag: max, tarief: 0 },
    ];
    const u = simuleer(
      basis,
      pasToe(params, [
        ...partijWijzigingen({ ...partij("cda"), maatregelen }),
        { parameter: "heffingskortingen.arbeid.staffel", zet: staffel(5000) },
        { parameter: "heffingskortingen.arbeid.staffelAow", zet: staffel(2498) },
      ]),
    );
    expect(u.saldoMld).toBeGreaterThan(-4.8);
    expect(u.saldoMld).toBeLessThan(-3.8);
  });
});
