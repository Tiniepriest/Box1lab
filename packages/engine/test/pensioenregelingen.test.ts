import { describe, expect, it } from "vitest";
import {
  GEMIDDELD,
  geschattePensioenpremie,
  pensioenSchatting,
  premieVolgensKoppeling,
  premieVolgensRegeling,
  valideerInvoer,
  valideerPensioenregelingen,
  zoekRegelingen,
} from "../src/index.ts";
import { laadPensioenregelingen, laadPopulatie } from "../src/node/index.ts";

const r26 = laadPensioenregelingen(2026)!;
const regeling = (id: string) => r26.regelingen.find((r) => r.id === id)!;

describe("pensioenregelingen (D-104)", () => {
  it("het bestand voor 2026 is er en geldig; een jaar zonder bestand geeft null", () => {
    expect(r26.jaar).toBe(2026);
    expect(r26.regelingen.length).toBeGreaterThanOrEqual(14);
    expect(laadPensioenregelingen(1999)).toBeNull();
  });

  it("weigert een dubbel id", () => {
    const x = r26.regelingen[0]!;
    expect(() => valideerPensioenregelingen({ jaar: 2026, regelingen: [x, x] })).toThrow(/twee keer/);
  });

  it("ABP: 8,13% van het loon boven € 19.200, tot € 137.800", () => {
    const abp = regeling("abp");
    expect(premieVolgensRegeling(50000, { deeltijd: 1 }, abp)).toBeCloseTo((50000 - 19200) * 0.0813, 6);
    expect(premieVolgensRegeling(15000, { deeltijd: 1 }, abp)).toBe(0);
    expect(premieVolgensRegeling(200000, { deeltijd: 1 }, abp)).toBeCloseTo((137800 - 19200) * 0.0813, 6);
  });

  it("deeltijd: (voltijdloon − franchise) × deeltijd, zoals het ABP-voorbeeld", () => {
    // ABP: (€ 55.000 − € 19.200) × 80% = € 28.640 grondslag; het deeltijdloon is € 44.000.
    expect(premieVolgensRegeling(44000, { deeltijd: 0.8 }, regeling("abp"))).toBeCloseTo(28640 * 0.0813, 6);
    expect(premieVolgensRegeling(44000, { deeltijd: 0 }, regeling("abp"))).toBe(0);
  });

  it("delen tellen op; een deel zonder maximum (WIA-excedent) telt alleen boven zijn franchise", () => {
    const vvt = regeling("pfzw-vvt");
    expect(premieVolgensRegeling(60000, { deeltijd: 1 }, vvt)).toBeCloseTo((60000 - 17283) * 0.1295, 6);
    expect(premieVolgensRegeling(160000, { deeltijd: 1 }, vvt)).toBeCloseTo(
      (137800 - 17283) * 0.1295 + (160000 - 79409) * 0.017,
      6,
    );
  });

  it("goederenvervoer: werknemersdeel plus WIA-premie, tot het maximumloon (voorbeeld van het fonds)", () => {
    // Pensioenfonds Vervoer: grondslag € 2.982,36 per maand zonder overwerk is (€ 3.655,24 − € 1.440,25).
    const maand = premieVolgensRegeling(3655.24186 * 12, { deeltijd: 1 }, regeling("vervoer-goederen")) / 12;
    expect(maand).toBeCloseTo((3655.24186 - 1440.25) * (0.1016 + 0.009), 2);
  });

  it("uitzendwerk (StiPP): franchise en maximum per gewerkt uur, zoals het rekenvoorbeeld van het fonds", () => {
    const stipp = regeling("stipp");
    // 30 uur per week, € 25 per uur: (25 − 9,24) × 7,5% per uur.
    const loon = 25 * 30 * 52;
    expect(premieVolgensRegeling(loon, { urenPerWeek: 30 }, stipp)).toBeCloseTo(
      (25 - 9.24) * 0.075 * 30 * 52,
      6,
    );
    // Boven het maximum uurloon telt alleen het maximum.
    expect(premieVolgensRegeling(60 * 30 * 52, { urenPerWeek: 30 }, stipp)).toBeCloseTo(
      (42.42 - 9.24) * 0.075 * 30 * 52,
      6,
    );
    // Zonder uren geen premie; een deeltijdfactor zegt bij een regeling per uur niets.
    expect(premieVolgensRegeling(loon, { urenPerWeek: 0 }, stipp)).toBe(0);
    expect(premieVolgensRegeling(loon, { deeltijd: 1 }, stipp)).toBe(0);
  });

  it("PMT en Detailhandel: het werknemersdeel is een maximum", () => {
    const pmt = regeling("pmt");
    expect(pmt.werknemerMaximaal).toBe(true);
    expect(premieVolgensRegeling(50000, { deeltijd: 1 }, pmt)).toBeCloseTo((50000 - 19172) * 0.102799, 6);
    expect(premieVolgensRegeling(150000, { deeltijd: 1 }, pmt)).toBeCloseTo((99321 - 19172) * 0.102799, 6);
    expect(regeling("detailhandel").werknemerMaximaal).toBe(true);
  });

  it("schilders: een risicodeel zonder franchise telt over het hele loon tot het maximum", () => {
    expect(premieVolgensRegeling(40000, { deeltijd: 1 }, regeling("schilders"))).toBeCloseTo(
      (40000 - 19184) * 0.1382 + 40000 * 0.00615,
      6,
    );
  });

  describe("uitbreiding met de grootste fondsen (D-108)", () => {
    it("PME: maximaal 10,89% boven € 19.172, zoals het rekenvoorbeeld van het fonds", () => {
      const pme = regeling("pme");
      expect(pme.werknemerMaximaal).toBe(true);
      // PME: bij € 50.000 is de werknemersbijdrage maximaal € 3.357,17 per jaar.
      expect(premieVolgensRegeling(50000, { deeltijd: 1 }, pme)).toBeCloseTo(3357.17, 2);
      expect(premieVolgensRegeling(150000, { deeltijd: 1 }, pme)).toBeCloseTo((100731 - 19172) * 0.1089, 6);
    });

    it("Horeca: 8,4% boven de franchise plus 0,17% nabestaandenpensioen over het hele loon, tot € 52.294", () => {
      const horeca = regeling("horeca");
      expect(premieVolgensRegeling(30000, { deeltijd: 1 }, horeca)).toBeCloseTo(
        (30000 - 15308) * 0.084 + 30000 * 0.0017,
        6,
      );
      expect(premieVolgensRegeling(60000, { deeltijd: 1 }, horeca)).toBeCloseTo(
        (52294 - 15308) * 0.084 + 52294 * 0.0017,
        6,
      );
      expect(regeling("contractcatering").delen).toEqual(horeca.delen);
    });

    it("Schoonmaak: franchise en maximum per gewerkt uur", () => {
      // 30 uur per week, € 20 per uur: (20 − 7,72) × (8,6% + 2,1%) per uur.
      expect(premieVolgensRegeling(20 * 30 * 52, { urenPerWeek: 30 }, regeling("schoonmaak"))).toBeCloseTo(
        (20 - 7.72) * (0.086 + 0.021) * 30 * 52,
        6,
      );
    });

    it("PFZW-sectoren: ziekenhuizen en ggz betalen de helft, sociaal werk 12,9% zonder WIA-excedent", () => {
      for (const id of ["pfzw-ziekenhuizen", "pfzw-ggz"])
        expect(premieVolgensRegeling(160000, { deeltijd: 1 }, regeling(id))).toBeCloseTo(
          premieVolgensRegeling(160000, { deeltijd: 1 }, regeling("pfzw-vvt")),
          6,
        );
      expect(premieVolgensRegeling(160000, { deeltijd: 1 }, regeling("pfzw-sociaal-werk"))).toBeCloseTo(
        (137800 - 17283) * 0.129,
        6,
      );
    });

    it("PGB Grafimedia en UWV: het werknemersdeel is een maximum", () => {
      expect(regeling("pgb-grafimedia").werknemerMaximaal).toBe(true);
      expect(premieVolgensRegeling(50000, { deeltijd: 1 }, regeling("pgb-grafimedia"))).toBeCloseTo(
        (50000 - 18958) * 0.0901,
        6,
      );
      expect(regeling("uwv").werknemerMaximaal).toBe(true);
      expect(premieVolgensRegeling(50000, { deeltijd: 1 }, regeling("uwv"))).toBeCloseTo(
        (50000 - 19131) * 0.0971,
        6,
      );
    });

    it("te vinden op sector en fonds", () => {
      expect(zoekRegelingen(r26.regelingen, "kok").map((r) => r.id)).toEqual(["horeca"]);
      expect(zoekRegelingen(r26.regelingen, "glazenwasser").map((r) => r.id)).toEqual(["schoonmaak"]);
      expect(zoekRegelingen(r26.regelingen, "metalektro").map((r) => r.id)).toEqual(["pme"]);
      // "uwv" zit ook in "bouwvakker"; wat in de naam of het fonds past, staat eerst.
      expect(zoekRegelingen(r26.regelingen, "uwv").map((r) => r.id)).toEqual(["uwv", "bpfbouw-bouw-infra"]);
      // Een umc valt onder ABP, een algemeen ziekenhuis onder PFZW: beide komen naar voren.
      expect(zoekRegelingen(r26.regelingen, "ziekenhuis").map((r) => r.id)).toEqual([
        "abp",
        "pfzw-ziekenhuizen",
      ]);
    });
  });

  it("verzekeraar of APF: de werkgever bepaalt, dus geen premie uit de lijst", () => {
    const w = regeling("werkgever-bepaalt");
    expect(w.werkgeverBepaalt).toBe(true);
    expect(premieVolgensRegeling(50000, { deeltijd: 1 }, w)).toBe(0);
    expect(zoekRegelingen(r26.regelingen, "Doenpensioen").map((r) => r.id)).toEqual(["werkgever-bepaalt"]);
    expect(zoekRegelingen(r26.regelingen, "brand new day").map((r) => r.id)).toEqual(["werkgever-bepaalt"]);
    // Een regeling zonder delen moet werkgeverBepaalt hebben, en andersom.
    const zonder = { ...w, werkgeverBepaalt: undefined };
    expect(() => valideerPensioenregelingen({ jaar: 2026, regelingen: [zonder] })).toThrow(/premiedeel/);
    const met = { ...regeling("abp"), werkgeverBepaalt: true };
    expect(() => valideerPensioenregelingen({ jaar: 2026, regelingen: [met] })).toThrow(/geen delen/);
  });

  it("zoeken op sector, beroep of fonds, zonder hoofdletters", () => {
    expect(zoekRegelingen(r26.regelingen, "Leraar").map((r) => r.id)).toEqual(["abp"]);
    expect(zoekRegelingen(r26.regelingen, "thuiszorg").map((r) => r.id)).toEqual(["pfzw-vvt"]);
    expect(zoekRegelingen(r26.regelingen, "pfzw").length).toBe(5);
    expect(zoekRegelingen(r26.regelingen, "").length).toBe(r26.regelingen.length);
    expect(zoekRegelingen(r26.regelingen, "astronaut")).toEqual([]);
    expect(zoekRegelingen(r26.regelingen, "uitzendkracht").map((r) => r.id)).toEqual(["stipp"]);
    expect(zoekRegelingen(r26.regelingen, "supermarkt").map((r) => r.id)).toEqual(["detailhandel"]);
    expect(zoekRegelingen(r26.regelingen, "installateur").map((r) => r.id)).toEqual(["pmt"]);
  });

  it("schatting uit de bevolking: oplopend met het loon, binnen de CBS-orde van grootte", () => {
    const s = pensioenSchatting(laadPopulatie(2026).huishoudens);
    expect(s.length).toBe(20);
    expect(s.at(-1)!.tot).toBeNull();
    for (const k of s) {
      expect(k.percentage).toBeGreaterThan(0);
      expect(k.percentage).toBeLessThan(12);
    }
    const midden = geschattePensioenpremie(50000, s);
    expect(midden / 50000).toBeGreaterThan(0.02);
    expect(midden / 50000).toBeLessThan(0.08);
    expect(geschattePensioenpremie(0, s)).toBe(0);
    expect(geschattePensioenpremie(1e7, s)).toBeCloseTo((1e7 * s.at(-1)!.percentage) / 100, 6);
  });

  describe("premie rekent mee met het loon (D-106)", () => {
    const schatting = pensioenSchatting(laadPopulatie(2026).huishoudens);
    const hulp = { regelingen: r26.regelingen, schatting };

    it("ABP: bij een ander loon opnieuw boven de franchise, met dezelfde deeltijd", () => {
      const k = { id: "abp", deeltijd: 0.8 };
      for (const loon of [20000, 44000, 60000, 150000])
        expect(premieVolgensKoppeling(loon, k, hulp)).toBeCloseTo(
          premieVolgensRegeling(loon, { deeltijd: 0.8 }, regeling("abp")),
          6,
        );
      // Onder de franchise (naar rato) geen premie; zonder deeltijd voltijd.
      expect(premieVolgensKoppeling(15000, k, hulp)).toBe(0);
      expect(premieVolgensKoppeling(50000, { id: "abp" }, hulp)).toBeCloseTo((50000 - 19200) * 0.0813, 6);
    });

    it("per uur met de uren, het gemiddelde bij het nieuwe loon, en null als er geen bedrag is", () => {
      expect(premieVolgensKoppeling(39000, { id: "stipp", urenPerWeek: 30 }, hulp)).toBeCloseTo(
        premieVolgensRegeling(39000, { urenPerWeek: 30 }, regeling("stipp")),
        6,
      );
      expect(premieVolgensKoppeling(70000, { id: GEMIDDELD }, hulp)).toBeCloseTo(
        geschattePensioenpremie(70000, schatting),
        6,
      );
      expect(premieVolgensKoppeling(50000, { id: "werkgever-bepaalt" }, hulp)).toBeNull();
      expect(premieVolgensKoppeling(50000, { id: "bestaat-niet" }, hulp)).toBeNull();
    });

    it("de koppeling mag in de invoer staan, en 'gemiddeld' is geen id van een regeling", () => {
      const persoon = {
        leeftijd: 40,
        soort: "loondienst",
        bedrag: 4000,
        periode: "maand",
        inclusiefVakantiegeld: false,
        pensioenpremiePerMaand: 200,
        pensioenregeling: { id: "abp", deeltijd: 1 },
      };
      const invoer = {
        personen: [persoon],
        kinderen: [],
        wonen: "huur",
        huurPerMaand: 0,
        woz: 0,
        hypotheekrente: 0,
        vermogen: 0,
      };
      expect(valideerInvoer(invoer).personen[0]!.pensioenregeling).toEqual({ id: "abp", deeltijd: 1 });
      const fout = { ...regeling("abp"), id: GEMIDDELD };
      expect(() => valideerPensioenregelingen({ jaar: 2026, regelingen: [fout] })).toThrow(/gereserveerd/);
    });
  });
});

describe("pensioenregelingen 2027 (D-124)", () => {
  const r27 = laadPensioenregelingen(2027)!;
  const in27 = (id: string) => r27.regelingen.find((r) => r.id === id)!;

  it("dezelfde regelingen als in 2026, met dezelfde zoekwoorden", () => {
    expect(r27.jaar).toBe(2027);
    expect(r27.regelingen.map((r) => [r.id, r.zoekwoorden])).toEqual(
      r26.regelingen.map((r) => [r.id, r.zoekwoorden]),
    );
  });

  it("wat nog gelijk is aan 2026, staat als raming", () => {
    for (const r of r27.regelingen) {
      if (r.werkgeverBepaalt) continue;
      const oud = r26.regelingen.find((o) => o.id === r.id)!;
      if (JSON.stringify(r.delen) === JSON.stringify(oud.delen)) expect(r.bron, r.id).toContain("Raming:");
    }
  });

  it("ABP 2027: spaarpremie en opslagen boven € 19.900, nabestaandenrisico over het hele loon", () => {
    expect(premieVolgensRegeling(50000, { deeltijd: 1 }, in27("abp"))).toBeCloseTo(
      (50000 - 19900) * (0.0732 + 0.0038) + 50000 * 0.0025,
      6,
    );
  });

  it("PFZW 2027: WIA-excedent boven € 82.543; ziekenhuizen niet als raming, ggz wel", () => {
    expect(premieVolgensRegeling(160000, { deeltijd: 1 }, in27("pfzw-ziekenhuizen"))).toBeCloseTo(
      (137800 - 17932) * 0.1295 + (160000 - 82543) * 0.01585,
      6,
    );
    expect(in27("pfzw-ziekenhuizen").bron).not.toContain("Raming:");
    expect(in27("pfzw-ggz").bron).toContain("Raming:");
  });
});
