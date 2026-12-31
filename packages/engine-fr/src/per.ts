import { calculer } from "./calcul.ts";
import type { Foyer } from "./foyer.ts";
import { plafondsPer } from "./regels/per.ts";
import type { Parametres } from "./schema.ts";

/* Wat levert inleggen op een PER op, nu en later? De uitkomst later hangt van aannames af die de bezoeker kiest. */

export interface HypothesesPer {
  /** Inleg per jaar van de eerste volwassene. */
  versement: number;
  annees: number;
  /** Rendement per jaar na kosten, fractie. */
  rendement: number;
  /** Tarief van de inkomstenbelasting bij opname, fractie. */
  tauxSortie: number;
  /** Heffing over de winst bij opname, fractie. */
  tauxGains: number;
}

export interface ResultatPer {
  plafond: number;
  deduit: number;
  /** Lagere inkomstenbelasting dit jaar. */
  economie: number;
  /** Verandering van toeslagen (normaal nul). */
  effetPrestations: number;
  effortReel: number;
  /** Voordeel als deel van de inleg. */
  tauxEffectif: number;
  capitalBrut: number;
  versementsTotal: number;
  /** Jaren waarin de inleg nog aftrekbaar is (tot de leeftijdsgrens). */
  anneesDeduites: number;
  impotSortie: number;
  capitalNet: number;
  /** Dezelfde inspanning zonder PER: het netto bedrag gespaard met hetzelfde rendement en dezelfde heffing op winst. */
  sansPer: number;
}

export function simulerPer(f: Foyer, p: Parametres, h: HypothesesPer): ResultatPer {
  // Een inleg van de partner blijft staan; we meten alleen wat de inleg van de eerste volwassene toevoegt.
  const metPer = (per: number): Foyer => ({
    ...f,
    adultes: f.adultes.map((a, i) => (i === 0 ? { ...a, per } : a)),
  });
  const zonder = calculer(metPer(0), p);
  const met = calculer(metPer(h.versement), p);
  const a = p.abattements.salaires;
  const naAftrek = f.adultes.map((x, i) => {
    const imp = x.situation === "salarie" ? zonder.parAdulte[i]!.imposable : 0;
    return imp - Math.min(imp, Math.max(a.minimum, Math.min(a.maximum, a.taux * imp)));
  });
  const economie = zonder.impot.impot - met.impot.impot;
  const deduit = met.perDeduit - zonder.perDeduit;
  const n = h.annees;
  const versementsTotal = h.versement * n;
  // Vanaf de leeftijdsgrens is de inleg niet meer aftrekbaar: dan geen belastingvoordeel, en ook geen belasting later.
  const anneesDeduites = Math.min(n, Math.max(0, p.per.age_limite - f.adultes[0]!.age));
  let capitalBrut = 0;
  let brutSans = 0;
  for (let jaar = 0; jaar < n; jaar++) {
    capitalBrut = capitalBrut * (1 + h.rendement) + h.versement;
    brutSans = brutSans * (1 + h.rendement) + h.versement - (jaar < anneesDeduites ? economie : 0);
  }
  const effortTotal = versementsTotal - economie * anneesDeduites;
  // Alleen afgetrokken inleg wordt bij opname belast; de winst apart.
  const impotSortie = deduit * anneesDeduites * h.tauxSortie + (capitalBrut - versementsTotal) * h.tauxGains;
  return {
    plafond: plafondsPer(f, naAftrek, p).reduce((s, x) => s + x, 0),
    deduit,
    economie,
    effetPrestations: met.totalPrestations - zonder.totalPrestations,
    effortReel: h.versement - economie,
    tauxEffectif: h.versement > 0 ? economie / h.versement : 0,
    capitalBrut,
    versementsTotal,
    anneesDeduites,
    impotSortie,
    capitalNet: capitalBrut - impotSortie,
    sansPer: brutSans - (brutSans - effortTotal) * h.tauxGains,
  };
}
