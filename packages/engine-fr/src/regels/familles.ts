import type { Parametres } from "../schema.ts";

/*
 * Gezinstoeslagen, per jaar en vóór CRDS. `ressources` is het netto belastbare inkomen (na de aftrek van 10%). De
 * wet kijkt twee jaar terug; wij nemen aan dat het inkomen gelijk bleef.
 */

const centime = (x: number) => Math.round(x * 100) / 100;

export interface AllocationsFamiliales {
  /** Basisbedrag; dit deel telt mee als inkomen voor de prime d'activité. */
  base: number;
  /** Alles samen: basis, verhoging voor oudere kinderen en afbouw. */
  total: number;
}

export function allocationsFamiliales(
  enfants: readonly number[],
  ressources: number,
  p: Parametres,
): AllocationsFamiliales {
  const f = p.familles;
  const a = f.allocations_familiales;
  const n = enfants.filter((x) => x < f.age_limite).length;
  if (!a.actif || n < 2) return { base: 0, total: 0 };
  const plafond1 = a.plafonds.tranche_1 + n * a.plafonds.par_enfant;
  const plafond2 = a.plafonds.tranche_2 + n * a.plafonds.par_enfant;
  const modulation =
    ressources <= plafond1 ? 1 : ressources <= plafond2 ? a.modulation.tranche_2 : a.modulation.tranche_3;
  const base = centime(f.bmaf * (a.deux_enfants + (n - 2) * a.par_enfant_supplementaire)) * modulation;
  // Bij twee kinderen telt het oudste niet mee voor de verhoging.
  const oudste = Math.max(...enfants);
  const metVerhoging = enfants.filter((x) => x >= a.majoration.age && x < f.age_limite).length;
  const verhoogd = n >= 3 ? metVerhoging : Math.max(0, metVerhoging - (oudste >= a.majoration.age ? 1 : 0));
  const majoration = verhoogd * centime(f.bmaf * a.majoration.taux) * modulation;
  const maand = base + majoration;
  // Net boven een grens daalt de toeslag geleidelijk.
  const depassement =
    ressources > plafond2
      ? (ressources - plafond2) / 12
      : ressources > plafond1
        ? (ressources - plafond1) / 12
        : 0;
  const degressif = depassement > 0 ? Math.max(0, maand - depassement) : 0;
  return { base: 12 * base, total: 12 * (maand + degressif) };
}

type Plafond = Parametres["familles"]["complement_familial"]["plafond"];

const plafondFamille = (x: Plafond, n: number, verhoogd: boolean) =>
  x.base +
  Math.min(n, 2) * x.par_enfant +
  Math.max(0, n - 2) * x.a_partir_du_3e +
  (verhoogd ? x.deux_revenus_ou_isole : 0);

/** `base` is het gewone bedrag, zoals het meetelt voor de prime d'activité; `total` wat het gezin krijgt. */
export function complementFamilial(
  enfants: readonly number[],
  ressources: number,
  deuxRevenusOuIsole: boolean,
  p: Parametres,
): { base: number; total: number } {
  const f = p.familles;
  const c = f.complement_familial;
  // Kinderen onder 3 jaar tellen voor de PAJE; samen met de PAJE is er geen complément familial.
  const n = enfants.filter((x) => x >= c.age_minimum).length;
  if (!c.actif || n < c.enfants_minimum || n < enfants.length) return { base: 0, total: 0 };
  const plafond = plafondFamille(c.plafond, n, deuxRevenusOuIsole);
  const maand = f.bmaf * c.taux_base;
  const base =
    ressources <= plafond ? maand : Math.max(0, Math.min(maand, (plafond + 12 * maand - ressources) / 12));
  const majore =
    ressources <= plafondFamille(c.plafond_majore, n, deuxRevenusOuIsole) ? f.bmaf * c.taux_majore : 0;
  return { base: 12 * base, total: 12 * centime(Math.max(base, majore)) };
}

export function rentreeScolaire(enfants: readonly number[], ressources: number, p: Parametres): number {
  const r = p.familles.rentree_scolaire;
  if (!r.actif) return 0;
  const vol = enfants.reduce((som, x) => {
    const m = r.montants.find((t) => x >= t.age_de && x <= t.age_a);
    return som + (m ? m.taux * p.familles.bmaf : 0);
  }, 0);
  const plafond = r.plafond.base + enfants.length * r.plafond.par_enfant;
  const bedrag = Math.max(0, vol - Math.max(0, ressources - plafond));
  return bedrag >= r.minimum ? bedrag : 0;
}

export function soutienFamilial(enfants: number, p: Parametres): number {
  return 12 * enfants * p.familles.soutien_familial.taux * p.familles.bmaf;
}

/** Vast bedrag per kind uit het plan van een kandidaat; nu nul. Het derde kind heeft een eigen bedrag. */
export function revenuFamilial(enfants: readonly number[], p: Parametres): number {
  const r = p.revenu_familial;
  const n = enfants.filter((x) => x < r.age_limite).length;
  return 12 * (n * r.montant_mensuel + (n >= 3 ? r.montant_mensuel_3e - r.montant_mensuel : 0));
}
