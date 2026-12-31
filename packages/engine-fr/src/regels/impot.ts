import type { Parametres } from "../schema.ts";

/** De belastingregels zonder bron: die van dit jaar, of die van vorig jaar voor een toets. */
export type ReglesImpot = Omit<Parametres["impot"], "bron">;

/* Inkomstenbelasting van het huishouden: schijven per part, plafond op het voordeel van kinderen, décote. */

export interface Impot {
  parts: number;
  /** Belasting vóór décote. */
  avantDecote: number;
  decote: number;
  impot: number;
  /** Hoogste schijf waar het inkomen per part in valt. */
  tranche: number;
  /** Het voordeel van de kinderparts is begrensd. */
  plafonne: boolean;
}

export function bareme(revenu: number, regles: ReglesImpot): number {
  const b = regles.bareme;
  return b.reduce((som, t, i) => {
    const boven = b[i + 1]?.seuil ?? Infinity;
    return som + t.taux * Math.max(0, Math.min(revenu, boven) - t.seuil);
  }, 0);
}

export function nombreDeParts(couple: boolean, enfants: number, regles: ReglesImpot): number {
  const d = regles.parts;
  let parts = couple ? 2 : 1;
  if (enfants >= 1) parts += d.enfant_1 + (couple ? 0 : d.parent_isole);
  if (enfants >= 2) parts += d.enfant_2;
  return parts + Math.max(0, enfants - 2) * d.enfant_3_et_plus;
}

export function calculerImpot(revenu: number, couple: boolean, enfants: number, i: ReglesImpot): Impot {
  const base = couple ? 2 : 1;
  const parts = nombreDeParts(couple, enfants, i);
  const plein = bareme(revenu / parts, i) * parts;
  // Zonder kinderparts, verminderd met het hoogste voordeel dat de kinderen mogen opleveren.
  const supplement = parts - base;
  const premierEnfantIsole = !couple && enfants > 0 ? Math.min(supplement, 1) : 0;
  const avantage =
    // De hele part voor het eerste kind van een alleenstaande ouder heeft een eigen maximum.
    (premierEnfantIsole === 1 ? i.plafonnement.parent_isole_premier_enfant : 0) +
    (supplement - (premierEnfantIsole === 1 ? 1 : 0)) * 2 * i.plafonnement.demi_part;
  const sansEnfants = bareme(revenu / base, i) * base;
  const plancher = i.plafonnement.actif ? sansEnfants - avantage : 0;
  const plafonne = supplement > 0 && plancher > plein;
  const avantDecote = Math.max(plein, plancher, 0);
  const grens = couple ? i.decote.couple : i.decote.celibataire;
  const decote = Math.min(avantDecote, Math.max(0, grens - i.decote.taux * avantDecote));
  const net = avantDecote - decote;
  const parPart = revenu / (plafonne ? base : parts);
  return {
    parts,
    avantDecote,
    decote,
    impot: net < i.seuil_recouvrement ? 0 : net,
    tranche: i.bareme.filter((t) => parPart > t.seuil).at(-1)?.taux ?? 0,
    plafonne,
  };
}
