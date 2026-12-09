import { describe, expect, it } from "vitest";
import {
  geschattePensioenpremie,
  pensioenSchatting,
  premieVolgensRegeling,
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
    expect(zoekRegelingen(r26.regelingen, "pfzw").length).toBe(2);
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
});
