import type { Adulte } from "../foyer.ts";
import type { Parametres } from "../schema.ts";

/* Van bruto naar netto: premies, CSG en CRDS. Alles per jaar, bij een gelijk bedrag per maand. */

export interface Retenues {
  brut: number;
  cotisations: number;
  csgDeductible: number;
  csgNonDeductible: number;
  crds: number;
  /** Op de bank vóór de inkomstenbelasting. */
  net: number;
  /** Belastbaar bedrag vóór de aftrek van 10%. */
  imposable: number;
}

function resultat(
  brut: number,
  cotisations: number,
  csgDeductible: number,
  csgNonDeductible: number,
  crds: number,
  toutDeductible: boolean,
  nonDeductibleAutre = 0,
): Retenues {
  const net = brut - cotisations - nonDeductibleAutre - csgDeductible - csgNonDeductible - crds;
  return {
    brut,
    cotisations: cotisations + nonDeductibleAutre,
    csgDeductible,
    csgNonDeductible,
    crds,
    net,
    imposable: net + nonDeductibleAutre + (toutDeductible ? 0 : csgNonDeductible + crds),
  };
}

export function retenuesSalaire(a: Pick<Adulte, "brut" | "cadre">, p: Parametres): Retenues {
  const c = p.cotisations;
  const pass = p.plafond_securite_sociale.annuel;
  const b = a.brut;
  const t1 = Math.min(b, pass);
  const jusquaT2 = Math.min(b, c.plafond_tranche_2 * pass);
  const t2 = jusquaT2 - t1;
  const cotisations =
    c.vieillesse_plafonnee * t1 +
    c.vieillesse_deplafonnee * b +
    c.agirc_arrco.tranche_1 * t1 +
    c.agirc_arrco.tranche_2 * t2 +
    c.ceg.tranche_1 * t1 +
    c.ceg.tranche_2 * t2 +
    (b > pass ? c.cet * jusquaT2 : 0) +
    (a.cadre ? c.apec * Math.min(b, c.plafond_apec * pass) : 0);
  const g = p.csg.activite;
  const assiette = (x: number) => x - g.abattement * Math.min(x, g.abattement_plafond * pass);
  const assietteCsg = assiette(b) - assiette(Math.min(b, 12 * g.exoneration_mensuelle));
  return resultat(
    b,
    cotisations,
    g.deductible * assietteCsg,
    g.non_deductible * assietteCsg,
    p.csg.crds * assiette(b),
    g.integralement_deductible,
  );
}

export type TauxRetraite = "exonere" | "reduit" | "median" | "normal";
export const TAUX_RETRAITE: readonly TauxRetraite[] = ["exonere", "reduit", "median", "normal"];

/** Welk CSG-tarief hoort bij dit revenu fiscal de référence? */
export function tauxRetraite(rfr: number, parts: number, p: Parametres): TauxRetraite {
  const s = p.csg.retraite.seuils;
  const grens = (x: { base: number; demi_part: number }) => x.base + (parts - 1) * 2 * x.demi_part;
  if (rfr <= grens(s.reduit)) return "exonere";
  if (rfr < grens(s.median)) return "reduit";
  return rfr < grens(s.normal) ? "median" : "normal";
}

export function retenuesRetraite(
  a: Pick<Adulte, "brut" | "complementaire">,
  t: TauxRetraite,
  p: Parametres,
): Retenues {
  if (t === "exonere") return resultat(a.brut, 0, 0, 0, 0, false);
  const r = p.csg.retraite;
  return resultat(
    a.brut,
    r.maladie_complementaire * Math.min(a.complementaire, a.brut),
    r[t].deductible * a.brut,
    r[t].non_deductible * a.brut,
    p.csg.crds * a.brut,
    false,
    t === "reduit" ? 0 : r.casa * a.brut,
  );
}
