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
    expect(r26.regelingen.length).toBeGreaterThanOrEqual(8);
    expect(laadPensioenregelingen(1999)).toBeNull();
  });

  it("weigert een dubbel id", () => {
    const x = r26.regelingen[0]!;
    expect(() => valideerPensioenregelingen({ jaar: 2026, regelingen: [x, x] })).toThrow(/twee keer/);
  });

  it("ABP: 8,13% van het loon boven € 19.200, tot € 137.800", () => {
    const abp = regeling("abp");
    expect(premieVolgensRegeling(50000, 1, abp)).toBeCloseTo((50000 - 19200) * 0.0813, 6);
    expect(premieVolgensRegeling(15000, 1, abp)).toBe(0);
    expect(premieVolgensRegeling(200000, 1, abp)).toBeCloseTo((137800 - 19200) * 0.0813, 6);
  });

  it("deeltijd: (voltijdloon − franchise) × deeltijd, zoals het ABP-voorbeeld", () => {
    // ABP: (€ 55.000 − € 19.200) × 80% = € 28.640 grondslag; het deeltijdloon is € 44.000.
    expect(premieVolgensRegeling(44000, 0.8, regeling("abp"))).toBeCloseTo(28640 * 0.0813, 6);
    expect(premieVolgensRegeling(44000, 0, regeling("abp"))).toBe(0);
  });

  it("delen tellen op; een deel zonder maximum (WIA-excedent) telt alleen boven zijn franchise", () => {
    const vvt = regeling("pfzw-vvt");
    expect(premieVolgensRegeling(60000, 1, vvt)).toBeCloseTo((60000 - 17283) * 0.1295, 6);
    expect(premieVolgensRegeling(160000, 1, vvt)).toBeCloseTo(
      (137800 - 17283) * 0.1295 + (160000 - 79409) * 0.017,
      6,
    );
  });

  it("goederenvervoer: werknemersdeel plus WIA-premie, tot het maximumloon (voorbeeld van het fonds)", () => {
    // Pensioenfonds Vervoer: grondslag € 2.982,36 per maand zonder overwerk is (€ 3.655,24 − € 1.440,25).
    const maand = premieVolgensRegeling(3655.24186 * 12, 1, regeling("vervoer-goederen")) / 12;
    expect(maand).toBeCloseTo((3655.24186 - 1440.25) * (0.1016 + 0.009), 2);
  });

  it("zoeken op sector, beroep of fonds, zonder hoofdletters", () => {
    expect(zoekRegelingen(r26.regelingen, "Leraar").map((r) => r.id)).toEqual(["abp"]);
    expect(zoekRegelingen(r26.regelingen, "thuiszorg").map((r) => r.id)).toEqual(["pfzw-vvt"]);
    expect(zoekRegelingen(r26.regelingen, "pfzw").length).toBe(2);
    expect(zoekRegelingen(r26.regelingen, "").length).toBe(r26.regelingen.length);
    expect(zoekRegelingen(r26.regelingen, "astronaut")).toEqual([]);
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
