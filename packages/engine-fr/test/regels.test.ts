import { describe, expect, it } from "vitest";
import {
  appliquer,
  calculer,
  calculerImpot,
  effetCandidat,
  foyerSchema,
  simulerPer,
  tauxMarginal,
  valideerCandidat,
  type Foyer,
} from "../src/index.ts";
import { laadElection, laadElections, laadParametres } from "../src/node/index.ts";

const p = laadParametres(2027);
const foyer = (x: unknown): Foyer => foyerSchema.parse(x);
const salarie = (brut: number, extra = {}) => ({ age: 39, situation: "salarie", brut, ...extra });

describe("inkomstenbelasting", () => {
  // Gepubliceerde voorbeelden: strategie-fiscale.fr/impots/bareme-impot-2027
  it("alleenstaand, € 30.000 belastbaar", () =>
    expect(calculerImpot(30000, false, 0, p.impot).impot).toBeCloseTo(1984, 0));
  it("paar met twee kinderen, € 90.000: plafond actief", () => {
    const i = calculerImpot(90000, true, 2, p.impot);
    expect(i.plafonne).toBe(true);
    expect(i.impot).toBeCloseTo(9210.5, 0);
  });
  it("int niets onder € 61", () => {
    const r = calculer(foyer({ adultes: [salarie(24000)] }), p);
    expect(r.impot.avantDecote - r.impot.decote).toBeGreaterThan(0);
    expect(r.impot.impot).toBe(0);
  });
  it("zonder plafond daalt de belasting verder", () => {
    const zonder = appliquer(p, [{ parameter: "impot.plafonnement.actif", zet: false }]);
    expect(calculerImpot(90000, true, 2, zonder.impot).impot).toBeLessThan(
      calculerImpot(90000, true, 2, p.impot).impot,
    );
  });
});

describe("pensioen", () => {
  it("aftrek hoogstens € 1.000 per huishouden als er belasting betaald wordt", () => {
    const r = calculer(foyer({ adultes: [{ age: 70, situation: "retraite", brut: 40000 }] }), p);
    expect(r.parAdulte[0]!.imposable - r.revenuImposable).toBeCloseTo(1000, 6);
  });
  it("wie geen belasting betaalt houdt de volle 10%", () => {
    const r = calculer(foyer({ adultes: [{ age: 63, situation: "retraite", brut: 18000 }] }), p);
    expect(r.impot.impot).toBe(0);
    expect(r.parAdulte[0]!.imposable - r.revenuImposable).toBeGreaterThan(1000);
  });
  it("1% ziektepremie alleen over het aanvullend pensioen", () => {
    const zonder = calculer(foyer({ adultes: [{ age: 70, situation: "retraite", brut: 40000 }] }), p);
    const met = calculer(
      foyer({ adultes: [{ age: 70, situation: "retraite", brut: 40000, complementaire: 10000 }] }),
      p,
    );
    expect(zonder.netAvantImpot - met.netAvantImpot).toBeCloseTo(100, 6);
  });
});

describe("eigenschappen", () => {
  it("netto stijgt altijd met bruto", () => {
    let vorige = -1;
    for (let brut = 0; brut <= 250000; brut += 500) {
      const net = calculer(foyer({ adultes: [salarie(brut)] }), p).netAvantImpot;
      expect(net).toBeGreaterThan(vorige);
      vorige = net;
    }
  });
  it("in de décote-zone is de druk op belastbaar inkomen 16%, niet 11%", () => {
    const meer =
      calculerImpot(25100, false, 0, p.impot).impot - calculerImpot(25000, false, 0, p.impot).impot;
    expect(meer / 100).toBeCloseTo(0.11 * 1.4525, 6);
  });
  it("marginale druk ligt tussen 0 en 100% voor een gewoon loon", () => {
    const m = tauxMarginal(foyer({ adultes: [salarie(36000)] }), p);
    expect(m).toBeGreaterThan(0.2);
    expect(m).toBeLessThan(0.6);
  });
});

describe("PER", () => {
  const h = { annees: 20, rendement: 0.03, tauxSortie: 0.11, tauxGains: 0.314 };
  it.each([
    [24000, 2000, 0],
    [36000, 2000, 320],
    [60000, 2000, 600],
  ])("bruto %i, inleg %i: voordeel ongeveer € %i", (brut, versement, verwacht) => {
    const r = simulerPer(foyer({ adultes: [salarie(brut)] }), p, { versement, ...h });
    // Bij € 24.000 valt hooguit een bedrag onder de inningsdrempel weg.
    expect(Math.abs(r.economie - verwacht)).toBeLessThan(3);
    expect(r.effetPrestations).toBeCloseTo(0, 6);
  });
  it("trekt nooit meer af dan de ruimte", () => {
    const r = simulerPer(foyer({ adultes: [salarie(60000)] }), p, { versement: 20000, ...h });
    expect(r.deduit).toBeCloseTo(r.plafond, 6);
    expect(r.deduit).toBeLessThan(20000);
  });
  it("stopt de aftrek op de leeftijdsgrens, ook in de prognose", () => {
    const r = simulerPer(foyer({ adultes: [{ ...salarie(60000), age: 60 }] }), p, {
      versement: 4000,
      annees: 25,
      rendement: 0.03,
      tauxSortie: 0.11,
      tauxGains: 0.314,
    });
    // Bedragen uit de onafhankelijke narekening (D-119).
    expect(r.anneesDeduites).toBe(10);
    expect(Math.abs(r.capitalNet - 127044)).toBeLessThan(2);
    expect(Math.abs(r.sansPer - 112974)).toBeLessThan(2);
  });
  it("houdt rekening met de PER van de partner", () => {
    const f = foyer({ adultes: [salarie(60000), { ...salarie(24000), per: 9000 }] });
    const r = simulerPer(f, p, { versement: 3000, ...h });
    expect(Math.abs(r.economie - 98)).toBeLessThan(3);
    expect(Math.abs(r.deduit - 612)).toBeLessThan(3);
  });
  it("vanaf 70 jaar geen aftrek", () => {
    const r = simulerPer(foyer({ adultes: [{ ...salarie(60000), age: 70 }] }), p, { versement: 2000, ...h });
    expect(r.economie).toBe(0);
  });
});

describe("plannen van kandidaten", () => {
  it("alle bestanden zijn geldig", () => {
    for (const id of laadElections()) expect(laadElection(id).candidats.length).toBeGreaterThan(0);
  });
  it("Attal: hoogstens € 271 CSG per maand minder bij € 3.000 bruto", () => {
    const c = laadElection("presidentielle-2027").candidats.find((x) => x.id === "attal")!;
    const f = foyer({ adultes: [salarie(36000)] });
    const met = appliquer(p, [{ parameter: "csg.activite.exoneration_mensuelle", zet: 3000 }]);
    const csg = calculer(f, p).csgCrds - calculer(f, met).csgCrds;
    expect(csg / 12).toBeCloseTo(0.092 * 0.9825 * 3000, 6);
    // Een deel gaat terug naar de staat: zonder aftrekbare CSG stijgt het belastbaar loon.
    expect(effetCandidat(f, p, c).total).toBeLessThan(csg);
  });
  it("Lisnard: 3 punten CSG op het minimumloon is ongeveer € 671 per jaar", () => {
    const f = foyer({ adultes: [salarie(12 * p.smic.mensuel)] });
    const met = appliquer(p, [{ parameter: "csg.activite.deductible", plus: -0.03 }]);
    expect(calculer(f, p).csgCrds - calculer(f, met).csgCrds).toBeCloseTo(671, 0);
  });
  it("Retailleau: € 960 per maand bij drie minderjarige kinderen", () => {
    const c = laadElection("presidentielle-2027").candidats.find((x) => x.id === "retailleau")!;
    const met = appliquer(
      p,
      c.mesures.flatMap((m) => m.changements.map((w) => ({ parameter: w.parametre, zet: w.valeur }))),
    );
    const r = calculer(foyer({ adultes: [salarie(30000), salarie(30000)], enfants: [4, 8, 12] }), met);
    expect(r.prestations.revenuFamilial).toBe(12 * 960);
    expect(r.prestations.allocationsFamiliales).toBe(0);
    expect(r.impot.parts).toBe(2);
  });
  it("effecten per maatregel tellen op tot het totaal", () => {
    const f = foyer({ adultes: [salarie(60000), salarie(40000)], enfants: [6, 9] });
    for (const c of laadElection("presidentielle-2027").candidats) {
      const e = effetCandidat(f, p, c);
      expect(e.parMesure.reduce((s, x) => s + x.effet, 0)).toBeCloseTo(e.total, 6);
    }
  });
  it("weigert publicatie zonder officiële status, controles en akkoord", () => {
    const basis = {
      id: "x",
      nom: "X",
      parti: "Y",
      statut_candidat: "annonce",
      statut_programme: "aucun",
      statut: "publie",
      mesures: [],
    };
    expect(() => valideerCandidat(basis, p)).toThrow(/officiële lijst/);
    expect(() => valideerCandidat({ ...basis, statut_candidat: "officiel" }, p)).toThrow(/controle 'source'/);
  });
});

describe("overgangsregel voor de aftrek op pensioen (wet 2026-1330, art. 7, II)", () => {
  const retraite = (brut: number, age = 70) => ({ situation: "retraite", brut, age });
  it("toetst op de belasting over het inkomen van vorig jaar", () => {
    const impot = (x: unknown) => calculer(foyer(x), p).impot.impot;
    // Net boven de grens van vorig jaar: geen uitzondering, dus wel belasting. Bedragen uit de onafhankelijke narekening.
    expect(Math.abs(impot({ adultes: [retraite(22290)] }) - 213)).toBeLessThan(6);
    expect(Math.abs(impot({ adultes: [retraite(19260), retraite(19260)] }) - 435)).toBeLessThan(10);
    expect(impot({ adultes: [retraite(21000)] })).toBe(0);
  });
  it("hangt niet af van de schijven in een scenario", () => {
    const q = appliquer(p, [{ parameter: "impot.bareme.1.seuil", zet: 14000 }]);
    expect(calculer(foyer({ adultes: [retraite(24000)] }), q).impot.impot).toBeGreaterThan(100);
  });
});
