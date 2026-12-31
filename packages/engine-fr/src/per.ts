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
  impotSortie: number;
  capitalNet: number;
  /** Dezelfde inspanning zonder PER: het netto bedrag gespaard met hetzelfde rendement en dezelfde heffing op winst. */
  sansPer: number;
}

/** Waarde na `n` jaar van een inleg aan het eind van elk jaar. */
function valeurFuture(versement: number, r: number, n: number): number {
  return r === 0 ? versement * n : versement * ((Math.pow(1 + r, n) - 1) / r);
}

export function simulerPer(f: Foyer, p: Parametres, h: HypothesesPer): ResultatPer {
  const metPer = (per: number): Foyer => ({
    ...f,
    adultes: f.adultes.map((a, i) => ({ ...a, per: i === 0 ? per : 0 })),
  });
  const zonder = calculer(metPer(0), p);
  const met = calculer(metPer(h.versement), p);
  const a = p.abattements.salaires;
  const naAftrek = f.adultes.map((x, i) => {
    const imp = x.situation === "salarie" ? zonder.parAdulte[i]!.imposable : 0;
    return imp - Math.min(imp, Math.max(a.minimum, Math.min(a.maximum, a.taux * imp)));
  });
  const economie = zonder.impot.impot - met.impot.impot;
  const effortReel = h.versement - economie;
  const n = h.annees;
  const capitalBrut = valeurFuture(h.versement, h.rendement, n);
  const versementsTotal = h.versement * n;
  // Alleen afgetrokken inleg wordt bij opname belast; de winst apart.
  const impotSortie = met.perDeduit * n * h.tauxSortie + (capitalBrut - versementsTotal) * h.tauxGains;
  const brutSans = valeurFuture(effortReel, h.rendement, n);
  return {
    plafond: plafondsPer(f, naAftrek, p).reduce((s, x) => s + x, 0),
    deduit: met.perDeduit,
    economie,
    effetPrestations: met.totalPrestations - zonder.totalPrestations,
    effortReel,
    tauxEffectif: h.versement > 0 ? economie / h.versement : 0,
    capitalBrut,
    versementsTotal,
    impotSortie,
    capitalNet: capitalBrut - impotSortie,
    sansPer: brutSans - (brutSans - effortReel * n) * h.tauxGains,
  };
}
