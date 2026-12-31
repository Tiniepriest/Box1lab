import { describe, expect, it } from "vitest";
import {
  alsWijzigingen,
  aowKortingFactor,
  berekenHuishouden,
  box3,
  draagkrachtkorting,
  effectVoorHuishouden,
  eigenWoningSaldo,
  heffingVoorKortingen,
  heffingskortingen,
  huishoudtoelage,
  kinderbijdrage,
  maakBasis,
  maakHuishouden,
  pasToe,
  partijWijzigingen,
  simuleer,
  splitsingsVerschil,
  valideerPartij,
  verschilBesteedbaar,
  verzilverbareKorting,
  type Huishouden,
  type PersoonKenmerken,
} from "../src/index.ts";
import {
  laadKalibratie,
  laadParameters,
  laadPopulatie,
  laadVerkiezing,
  laadVoorbeelden,
} from "../src/node/index.ts";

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

  it("alle tien gepubliceerd na controle door een AI-agent; JA21 met een noot (D-116, D-117)", () => {
    const zichtbaar = laadVerkiezing("tweede-kamer-2025").partijen;
    expect(zichtbaar).toHaveLength(10);
    expect(zichtbaar.every((x) => x.gecontroleerd_door === "een onafhankelijke AI-agent")).toBe(true);
    expect(zichtbaar.find((x) => x.id === "ja21")!.noot).toContain("CPB");
    expect(partijen.map((x) => x.naam)).toEqual([
      "BBB",
      "CDA",
      "ChristenUnie",
      "D66",
      "GroenLinks-PvdA",
      "JA21",
      "NSC",
      "SGP",
      "Volt",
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

  it(
    "CDA: kortingen, bevriezing en schijven kosten samen ongeveer wat het CPB noemt",
    { timeout: 20000 },
    () => {
      // Voor de bevolking met de volle arbeidskorting pas vanaf € 43.500: dan kost die evenveel als bij het CPB.
      // CPB: CDA_101 −10,2, 102 +0,4, 103 +7,6, 105 −3,4 en 108 +1,3 is samen −4,3 miljard (D-118).
      const basis = maakBasis(params, laadPopulatie(2026).huishoudens, laadKalibratie(2026));
      const maatregelen = partij("cda").maatregelen.filter((m) =>
        /kortingen|bevriezen|vier-schijven/.test(m.id),
      );
      expect(maatregelen.map((m) => m.id)).toEqual(["kortingen", "bevriezen", "vier-schijven"]);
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
      expect(u.saldoMld).toBeGreaterThan(-4.7);
      expect(u.saldoMld).toBeLessThan(-3.7);
    },
  );
});

describe("Tweede Kamerverkiezing 2025: SGP, Volt en JA21 (toetsgevallen uit het handoff-document, D-115)", () => {
  const { partijen, params } = laadVerkiezing("tweede-kamer-2025", true);
  const metPartij = (id: string) => pasToe(params, partijWijzigingen(partijen.find((x) => x.id === id)!));
  const sgp = metPartij("sgp");
  const volt = metPartij("volt");
  const ja21 = metPartij("ja21");
  const persoon = (aow = false): PersoonKenmerken => ({
    werkt: true,
    aow,
    alleenstaand: false,
    combinatiekorting: false,
  });
  /** Een paar of alleenstaande zonder pensioenpremie, met deze bruto inkomens. */
  const huishouden = (inkomens: number[], kinderen: number[] = []): Huishouden => ({
    leden: inkomens.map((inkomen) => ({ inkomen, soort: "werk", uitkering: 0 })),
    partners: inkomens.length === 2,
    kinderen,
    huurPerMaand: 0,
    hypotheekrente: 0,
    woz: 0,
    kinderopvang: [],
    vermogen: 0,
  });

  it("de nieuwe onderdelen doen niets in de huidige wet", () => {
    for (const jaar of [2026, 2027]) {
      const pj = laadParameters(jaar);
      for (const v of laadVoorbeelden().huishoudens) {
        const r = berekenHuishouden(maakHuishouden(v.invoer, pj), pj);
        expect([r.kinderbijdrage, r.draagkrachtkorting, r.huishoudtoelage]).toEqual([0, 0, 0]);
      }
      expect(pj.box1.splitsing).toBe("uit");
      expect(pj.box1.schijvenPerRol).toBeNull();
      expect(pj.eigenWoning.forfait.losTarief).toBeNull();
    }
  });

  it("een tarief in box 1 is nooit negatief, ook niet als de premies voor AOW'ers nog gelden", () => {
    // Alleen de schijven van JA21 (0% tot € 20.000), terwijl de AOW-verlaging van 17,9 punt nog geldt.
    const ja = partijen.find((x) => x.id === "ja21")!;
    const schijven = pasToe(params, alsWijzigingen(ja.maatregelen.find((m) => m.id === "drie-schijven")!));
    expect(heffingVoorKortingen(20000, schijven, true)).toBe(0);
    // De verlaging geldt alleen in de eerste schijf: daarboven 39%.
    expect(heffingVoorKortingen(30000, schijven, true)).toBeCloseTo(3900, 6);
  });

  it("SGP: kinderbijdrage, met afbouw per kind, vermogenstoets en het dubbele voor een alleenstaande ouder", () => {
    expect(kinderbijdrage(29000, [3, 8], true, 0, sgp)).toBeCloseTo(13270, 6);
    expect(kinderbijdrage(60000, [3, 8], true, 0, sgp)).toBeCloseTo(10712.5, 6);
    expect(kinderbijdrage(60000, [3, 8], true, 105000, sgp)).toBeCloseTo(6200, 6);
    expect(kinderbijdrage(60000, [3, 8], true, 104999, sgp)).toBeCloseTo(10712.5, 6);
    expect(kinderbijdrage(29000, [3, 8], false, 0, sgp)).toBeCloseTo(26540, 6);
    // Het variabele deel stopt bij nul; het vaste deel blijft.
    expect(kinderbijdrage(500000, [3, 8], true, 0, sgp)).toBeCloseTo(6200, 6);
    // Vanaf 18 jaar telt een kind niet meer mee; een kind van 4 krijgt € 1.143 extra.
    expect(kinderbijdrage(29000, [18], true, 0, sgp)).toBe(0);
    expect(kinderbijdrage(29000, [4], true, 0, sgp)).toBeCloseTo(3100 + 5030 + 1143, 6);
  });

  it("SGP: draagkrachtkorting per huishouden, met eigen bedragen voor gepensioneerden", () => {
    expect(draagkrachtkorting(80000, true, 0, false, sgp)).toBeCloseTo(4530.47, 2);
    expect(draagkrachtkorting(200000, true, 0, false, sgp)).toBeCloseTo(2601.97, 2);
    expect(draagkrachtkorting(80000, false, 0, false, sgp)).toBeCloseTo(2670.47, 2);
    expect(draagkrachtkorting(80000, true, 1, false, sgp)).toBeCloseTo(1666.75, 2);
    // Eén van de twee gepensioneerd: het gemiddelde. Met bijstand: niets.
    expect(draagkrachtkorting(80000, true, 0.5, false, sgp)).toBeCloseTo((4530.47 + 1666.75) / 2, 2);
    expect(draagkrachtkorting(20000, false, 0, true, sgp)).toBe(0);
  });

  it("SGP: de draagkrachtkorting wordt niet uitbetaald", () => {
    const r = berekenHuishouden(huishouden([12000]), sgp, params);
    expect(r.draagkrachtkorting).toBeLessThan(4340);
    expect(r.belasting).toBeCloseTo(0, 6);
  });

  it("SGP: het voordeel van de eigen woning telt alleen voor de korting die je kunt gebruiken", () => {
    // € 12.000: de draagkrachtkorting is groter dan de belasting, met en zonder hypotheek. Dan levert de woning niets op.
    const r = berekenHuishouden({ ...huishouden([12000]), woz: 300000, hypotheekrente: 6000 }, sgp, params);
    expect(r.belasting).toBeCloseTo(0, 6);
    expect(r.eigenWoning).toBeCloseTo(0, 6);
  });

  it("SGP: splitsing, € 90.000 en € 0: heffing vóór kortingen € 31.821,57 in plaats van € 33.511,10", () => {
    const delen = [90000, 0].map((inkomen) => ({ inkomen, posten: [], k: persoon() }));
    const zonder = delen.reduce((s, d) => s + heffingVoorKortingen(d.inkomen, sgp, false), 0);
    const verschil = splitsingsVerschil(delen, sgp);
    expect(zonder).toBeCloseTo(33511.1, 2);
    expect(zonder + verschil[0]! + verschil[1]!).toBeCloseTo(31821.57, 2);
    // In het huishouden: dezelfde besparing.
    const zonderSplitsing = pasToe(sgp, [{ parameter: "box1.splitsing", zet: "uit" }]);
    const paar = huishouden([90000, 0]);
    expect(
      berekenHuishouden(paar, zonderSplitsing, params).belasting -
        berekenHuishouden(paar, sgp, params).belasting,
    ).toBeCloseTo(33511.1 - 31821.57, 1);
  });

  it("SGP: splitsen is verplicht, ook als het nadeel geeft; bij JA21 is het een keuze (D-118)", () => {
    // Een AOW'er met € 25.000 en een werkende partner met € 10.000: splitsen geeft hier meer belasting.
    const paar: Huishouden = {
      ...huishouden([25000, 10000]),
      leden: [
        { inkomen: 25000, soort: "werk", uitkering: 14000, aowLeeftijd: true },
        { inkomen: 10000, soort: "werk", uitkering: 0 },
      ],
    };
    const keuze = pasToe(sgp, [{ parameter: "box1.splitsing", zet: "partners" }]);
    const uit = pasToe(sgp, [{ parameter: "box1.splitsing", zet: "uit" }]);
    const belasting = (q: typeof sgp) => berekenHuishouden(paar, q, params).belasting;
    expect(sgp.box1.splitsing).toBe("partnersVerplicht");
    expect(belasting(keuze)).toBeCloseTo(belasting(uit), 6);
    expect(belasting(sgp)).toBeGreaterThan(belasting(keuze) + 500);
    expect(ja21.box1.splitsing).toBe("partnersMetKinderen");
  });

  it("met AOW-premie krijgen AOW'ers ook hogere kortingen, in dezelfde verhouding (D-118)", () => {
    // Basispad: eerste schijf 35,36%, AOW'ers 17,46%. Met 4 punt AOW-premie (verlaging 13,9): 21,46 / 17,46.
    expect(params.heffingskortingen.aowGrondslag.tarief).toBe(params.box1.schijven[0]!.tarief);
    const factor = 21.46 / 17.46;
    expect(aowKortingFactor(params)).toBe(1);
    expect(aowKortingFactor(sgp)).toBeCloseTo(factor, 12);
    const premie = pasToe(params, [{ parameter: "box1.aowVerlagingEersteSchijf", zet: 13.9 }]);
    const k = { ...persoon(true), alleenstaand: true, combinatiekorting: true };
    const met = heffingskortingen(20000, 10000, premie, k);
    const zonder = heffingskortingen(20000, 10000, params, k);
    for (const soort of ["algemeen", "arbeid", "ouderen", "alleenstaandeOuderen", "combinatie"] as const) {
      expect(zonder[soort]).toBeGreaterThan(0);
      expect(met[soort]).toBeCloseTo(zonder[soort] * factor, 6);
    }
    // Wie de AOW-leeftijd niet heeft, merkt er niets van.
    expect(heffingskortingen(20000, 20000, premie, persoon()).totaal).toBeCloseTo(
      heffingskortingen(20000, 20000, params, persoon()).totaal,
      9,
    );
  });

  it("de factor voor AOW'ers hangt niet af van de schijven van het scenario (D-118)", () => {
    const zonderVerlaging = (schijf: number) =>
      aowKortingFactor(
        pasToe(params, [
          { parameter: "box1.schijven.0.tarief", zet: schijf },
          { parameter: "box1.aowVerlagingEersteSchijf", zet: 0 },
        ]),
      );
    // Geen AOW-premie meer apart: de kortingen van AOW'ers worden zo groot als die van anderen (35,36 / 17,46).
    for (const schijf of [0, 17.95, 20, 35.36])
      expect(zonderVerlaging(schijf)).toBeCloseTo(35.36 / 17.46, 12);
    // Een grotere verlaging geeft lagere kortingen, nooit onder 0.
    expect(
      aowKortingFactor(pasToe(params, [{ parameter: "box1.aowVerlagingEersteSchijf", zet: 30 }])),
    ).toBeCloseTo(5.36 / 17.46, 12);
    expect(aowKortingFactor(pasToe(params, [{ parameter: "box1.aowVerlagingEersteSchijf", zet: 40 }]))).toBe(
      0,
    );
    // Volt en JA21 schaffen de premies af: dezelfde factor, ook met hun schijven van 0%.
    expect(aowKortingFactor(volt)).toBeCloseTo(35.36 / 17.46, 12);
    expect(aowKortingFactor(ja21)).toBeCloseTo(35.36 / 17.46, 12);
  });

  it("SGP: AOW en bijstand houden hun bruto bedrag als de algemene heffingskorting verdwijnt (D-118)", () => {
    expect(sgp.uitkeringen.nettoKoppeling.aow).toBe(false);
    expect(sgp.uitkeringen.nettoKoppeling.bijstand).toBe(false);
  });

  it("SGP en ChristenUnie: aftrekposten werken tegen het nieuwe tarief (D-118)", () => {
    expect(sgp.eigenWoning.aftrekMaxTarief).toBe(37.12);
    expect(sgp.ondernemers.aftrekMaxTarief).toBe(37.12);
    expect(metPartij("christenunie").ondernemers.aftrekMaxTarief).toBe(33.3);
  });

  it("Volt: alleen de persoonsgebonden aftrek, de startersaftrek en de meewerkaftrek vervallen (D-118)", () => {
    const o = volt.overigeAftrekposten;
    expect(o.niveau).toBe(100);
    expect([o.posten.persoonsgebondenAftrek, o.posten.startersaftrek, o.posten.meewerkaftrek]).toEqual([
      0, 0, 0,
    ]);
    expect(o.posten.lijfrentePremieaftrek).toBe(params.overigeAftrekposten.posten.lijfrentePremieaftrek);
  });

  it(
    "overige aftrekposten per post: Volt, alles afgeschaft en niets veranderd (D-118)",
    { timeout: 20000 },
    () => {
      const basis = maakBasis(params, laadPopulatie(2026).huishoudens, laadKalibratie(2026));
      const post = (q: typeof params) => simuleer(basis, q).posten.overigeAftrek;
      const v = partijen.find((x) => x.id === "volt")!;
      const aftrek = pasToe(params, alsWijzigingen(v.maatregelen.find((m) => m.id === "aftrekposten")!));
      expect(post(aftrek)).toBeCloseTo(0.804 + 0.117 + 0.007, 9);
      const alles = pasToe(params, [{ parameter: "overigeAftrekposten.niveau", zet: 0 }]);
      expect(post(alles)).toBeCloseTo(0.804 + 1.378 + 0.626 + 0.117 + 0.007, 9);
      expect(post(params)).toBe(0);
    },
  );

  it("het basispad: de AOW-heffingskorting in dezelfde verhouding als de gewone (D-118)", () => {
    const t1 = params.box1.schijven[0]!.tarief;
    const deel = (t1 - params.box1.aowVerlagingEersteSchijf) / t1;
    const h = params.heffingskortingen.algemeen;
    expect(h.staffelAow[0]!.bedrag).toBeCloseTo(h.staffel[0]!.bedrag * deel, 0);
    expect(h.staffelAow[1]!.tarief).toBeCloseTo(h.staffel[1]!.tarief * deel, 3);
  });

  it("Volt: belasting per rol (alleenstaand, meestverdiener, minstverdiener)", () => {
    const tabel: [number, number, number, number][] = [
      [20000, 578.34, 578.34, 578.34],
      [30000, 5400.25, 3662.11, 2770.94],
      [48000, 15531.94, 14696.11, 10735.7],
      [80000, 32778.06, 32193.47, 27933.5],
      [150000, 72425.26, 70410.79, 66150.82],
    ];
    for (const [inkomen, alleen, meest, minst] of tabel) {
      expect(heffingVoorKortingen(inkomen, volt, false, "alleenstaand")).toBeCloseTo(alleen, 2);
      expect(heffingVoorKortingen(inkomen, volt, false, "meestverdiener")).toBeCloseTo(meest, 2);
      expect(heffingVoorKortingen(inkomen, volt, false, "minstverdiener")).toBeCloseTo(minst, 2);
      // AOW'ers betalen hetzelfde.
      expect(heffingVoorKortingen(inkomen, volt, true, "alleenstaand")).toBeCloseTo(alleen, 2);
    }
  });

  it("Volt: in een huishouden krijgt het hoogste inkomen de tarieven van de meestverdiener", () => {
    const belasting = (inkomens: number[]) => berekenHuishouden(huishouden(inkomens), volt, params).belasting;
    const toelage = 3240 + 2 * 1262;
    expect(belasting([48000, 30000])).toBeCloseTo(14696.11 + 2770.94 - toelage, 2);
    expect(belasting([30000, 48000])).toBeCloseTo(14696.11 + 2770.94 - toelage, 2);
    // Gelijke inkomens: de eerste is de meestverdiener.
    expect(belasting([30000, 30000])).toBeCloseTo(3662.11 + 2770.94 - toelage, 2);
    expect(belasting([30000])).toBeCloseTo(5400.25 - 3240 - 1262, 2);
  });

  it("Volt: huishoudtoelage, los van het inkomen", () => {
    expect(verzilverbareKorting(1, [], false, volt)).toBeCloseTo(4502, 6);
    expect(verzilverbareKorting(2, [], true, volt)).toBeCloseTo(5764, 6);
    expect(verzilverbareKorting(2, [3, 9], true, volt)).toBeCloseTo(12038, 6);
    expect(verzilverbareKorting(1, [3, 9], false, volt)).toBeCloseTo(14750, 6);
  });

  it("JA21: drie schijven met een belastingvrije voet, en splitsing alleen voor partners met kinderen", () => {
    expect(heffingVoorKortingen(30000, ja21, false)).toBeCloseTo(3900, 6);
    expect(heffingVoorKortingen(48000, ja21, false)).toBeCloseTo(10920, 6);
    expect(heffingVoorKortingen(80000, ja21, false)).toBeCloseTo(25050, 6);
    const delen = [80000, 0].map((inkomen) => ({ inkomen, posten: [], k: persoon() }));
    const verschil = splitsingsVerschil(delen, ja21);
    expect(heffingVoorKortingen(80000, ja21, false) + verschil[0]! + verschil[1]!).toBeCloseTo(15600, 6);
    const belasting = (kinderen: number[]) =>
      berekenHuishouden(huishouden([80000, 0], kinderen), ja21, params).belasting +
      berekenHuishouden(huishouden([80000, 0], kinderen), ja21, params).huishoudtoelage;
    expect(belasting([5])).toBeCloseTo(15600, 6);
    expect(belasting([])).toBeCloseTo(25050, 6);
    expect(belasting([18])).toBeCloseTo(25050, 6);
  });

  it("JA21: huishoudtoelage per persoon, aflopend met het inkomen", () => {
    expect(huishoudtoelage(25000, [false], [], false, ja21)).toBeCloseTo(7700, 6);
    expect(huishoudtoelage(37500, [false], [], false, ja21)).toBeCloseTo(3850, 6);
    expect(huishoudtoelage(40000, [false, false], [2, 7], true, ja21)).toBeCloseTo(15950, 6);
    expect(huishoudtoelage(65000, [false, false], [2, 7], true, ja21)).toBeCloseTo(8662.5, 6);
    expect(huishoudtoelage(40000, [false], [2, 7], false, ja21)).toBeCloseTo(11330, 6);
    expect(huishoudtoelage(52500, [true, true], [], true, ja21)).toBeCloseTo(7700, 6);
    expect(huishoudtoelage(25000, [true], [], false, ja21)).toBeCloseTo(12100, 6);
    // Een kind van 18 telt als kind, van 19 niet.
    expect(huishoudtoelage(0, [false], [18], false, ja21)).toBeCloseTo(7700 + 3850, 6);
    expect(huishoudtoelage(0, [false], [19], false, ja21)).toBeCloseTo(7700, 6);
    expect(huishoudtoelage(200000, [false, false], [2], true, ja21)).toBe(0);
  });

  it("JA21: het inkomen voor de toelage is netto, plus box 3 en 5% van de WOZ-waarde", () => {
    const h = { ...huishouden([30000]), woz: 300000, hypotheekrente: 0, vermogen: 150000 };
    const r = berekenHuishouden(h, ja21, params);
    const voordeel = box3({ bank: 150000, overig: 0, schulden: 0 }, false, ja21).voordeel;
    expect(voordeel).toBeGreaterThan(0);
    const netto = r.bruto - r.pensioenpremie - (r.belasting + r.huishoudtoelage) - r.zvw;
    expect(r.huishoudtoelage).toBeGreaterThan(0);
    expect(r.huishoudtoelage).toBeCloseTo(
      huishoudtoelage(netto + voordeel + 0.05 * 300000, [false], [], false, ja21),
      6,
    );
  });

  it("JA21: forfait boven € 500.000 apart belast tegen 47,5%; de rente blijft aftrekbaar", () => {
    expect(eigenWoningSaldo(0, 400000, ja21)).toMatchObject({ forfait: 0, losseHeffing: 0, saldo: 0 });
    expect(eigenWoningSaldo(5000, 600000, ja21)).toMatchObject({
      forfait: 1000,
      hillenAftrek: 0,
      saldo: -5000,
    });
    expect(eigenWoningSaldo(5000, 600000, ja21).losseHeffing).toBeCloseTo(475, 6);
    const h = { ...huishouden([60000]), woz: 600000 };
    const zonderWoning = berekenHuishouden(huishouden([60000]), ja21, params);
    const r = berekenHuishouden(h, ja21, params);
    expect(r.eigenWoning).toBeCloseTo(-475, 6);
    expect(
      r.belasting + r.huishoudtoelage - (zonderWoning.belasting + zonderWoning.huishoudtoelage),
    ).toBeCloseTo(475, 6);
  });

  it("bevolking: een lagere zorgpremie door beleid telt mee bij groepen, winnaars en Gini (D-119)", () => {
    const basis = maakBasis(p, laadPopulatie(2026).huishoudens, laadKalibratie(2026));
    const premie = p.zorg.nominalePremiePerVolwassene;
    const u = simuleer(
      basis,
      pasToe(p, [{ parameter: "zorg.nominalePremiePerVolwassene", zet: premie - 120 }]),
    );
    // De premie is geen post van de overheid; de zorgtoeslag hangt aan de standaardpremie.
    expect(Math.abs(u.saldoMld)).toBeLessThan(1e-9);
    // Niemand gaat erop achteruit, en elke inkomensgroep gaat erop vooruit.
    expect(u.winnaars[0]! + u.winnaars[1]!).toBe(0);
    for (const d of u.decielen) expect(d.gemiddeld).toBeGreaterThan(0);
    // Een vast bedrag per volwassene maakt de inkomens iets gelijker.
    expect(u.gini).toBeLessThan(basis.gini);
    // Per huishouden: € 120 per volwassene, net als bij effectVoorHuishouden.
    // Een stel zonder kinderen dat belasting betaalt.
    const i = basis.populatie.findIndex(
      (h, j) => h.leden.length === 2 && h.kinderen.length === 0 && basis.resultaten[j]!.belasting > 10000,
    );
    expect(verschilBesteedbaar(basis.resultaten[i]!, u.resultaten[i]!)).toBeCloseTo(240, 6);
    // Zonder ander premiebedrag is het gewoon het verschil in besteedbaar inkomen.
    const z = simuleer(basis, pasToe(p, [{ parameter: "box1.schijven.0.tarief", zet: 37 }]));
    expect(z.resultaten[i]!.besteedbaar).toBeLessThan(basis.resultaten[i]!.besteedbaar);
    expect(verschilBesteedbaar(basis.resultaten[i]!, z.resultaten[i]!)).toBe(
      z.resultaten[i]!.besteedbaar - basis.resultaten[i]!.besteedbaar,
    );
  });
});
