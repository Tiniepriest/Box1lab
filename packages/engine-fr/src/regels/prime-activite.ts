import type { Parametres } from "../schema.ts";

/* Prime d'activité, per jaar en vóór CRDS, bij een inkomen dat elke maand gelijk is. */

export interface PrimeInvoer {
  couple: boolean;
  enfants: readonly number[];
  /** Netto loon per volwassene per jaar (0 zonder werk). */
  salairesNets: readonly number[];
  /** Overig netto inkomen per jaar, zoals pensioen. */
  autresRevenus: number;
  /** Kinderbijslag en complément familial die als inkomen tellen, per jaar. */
  prestations: number;
  /** Kinderen waarvoor het gezin allocation de soutien familial krijgt. */
  enfantsSoutienFamilial: number;
  logementSansCharge: boolean;
}

export function primeActivite(x: PrimeInvoer, p: Parametres): number {
  const a = p.prime_activite;
  const salaires = x.salairesNets.map((s) => s / 12);
  if (!salaires.some((s) => s > 0)) return 0;
  const enfants = a.enfants_comptes ? x.enfants : [];
  const parents = x.couple ? 2 : 1;
  const personnes = parents + enfants.length;
  const m = a.majorations;
  const tot3 = 1 + (personnes >= 2 ? m.deuxieme_personne : 0) + (personnes >= 3 ? m.troisieme_personne : 0);
  const isoleJeuneEnfant = !x.couple && enfants.some((e) => e < a.isole.age_enfant);
  const taux = isoleJeuneEnfant
    ? a.isole.base + a.isole.par_enfant * enfants.length
    : tot3 +
      (personnes >= 4 ? (x.couple ? m.quatrieme_personne_couple : m.personne_supplementaire) : 0) +
      Math.max(0, personnes - 4) * m.personne_supplementaire;
  const forfaitaire = a.montant_de_base * taux;
  const bonus = Math.round(a.bonification.taux * a.montant_de_base * 100) / 100;
  const van = a.bonification.seuil_heures * p.smic.horaire;
  const tot = a.bonification.plafond_heures * p.smic.horaire;
  const bonification = salaires.reduce(
    (som, s) => som + Math.min(bonus, Math.max(0, (bonus * (s - van)) / (tot - van))),
    0,
  );
  const l = a.forfait_logement;
  const logement = x.logementSansCharge
    ? a.montant_de_base *
      tot3 *
      (personnes === 1 ? l.une_personne : personnes === 2 ? l.deux_personnes : l.trois_personnes)
    : 0;
  const activite = salaires.reduce((s, y) => s + y, 0);
  const ressources =
    activite +
    x.autresRevenus / 12 +
    x.prestations / 12 +
    x.enfantsSoutienFamilial * a.forfait_soutien_familial * p.familles.bmaf +
    logement;
  const prime =
    forfaitaire + bonification + a.part_revenus_activite * activite - Math.max(ressources, forfaitaire);
  return prime >= a.minimum_mensuel ? 12 * prime : 0;
}
