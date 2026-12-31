import { z } from "zod";
import { formatteerFouten, pasWijzigingenToe, type Wijziging } from "@box1lab/kern";

/* Schema van data/fr/parameters/<jaar>.yaml. Bedragen in euro, tarieven als fractie (0.11 = 11%). */

const taux = z.number().min(0).max(1);
const montant = z.number().min(0);
const bron = z.strictObject({
  statut: z.enum(["officiel", "calcule", "secondaire"]),
  texte: z.string().min(1),
  url: z.url(),
});
const csgTaux = z.strictObject({ deductible: taux, non_deductible: taux });
const seuil = z.strictObject({ base: montant, demi_part: montant });
const plafondFamille = z.strictObject({
  base: montant,
  par_enfant: montant,
  a_partir_du_3e: montant,
  deux_revenus_ou_isole: montant,
});

/** De regels van de belastingberekening zelf; ook gebruikt voor de toets op het inkomen van vorig jaar. */
const regelsImpot = {
  bareme: z
    .array(z.strictObject({ seuil: montant, taux }))
    .min(1)
    .refine((b) => b.every((t, i) => i === 0 || t.seuil > b[i - 1]!.seuil), "De schijven lopen op."),
  parts: z.strictObject({
    enfant_1: montant,
    enfant_2: montant,
    enfant_3_et_plus: montant,
    parent_isole: montant,
  }),
  plafonnement: z.strictObject({
    actif: z.boolean(),
    demi_part: montant,
    parent_isole_premier_enfant: montant,
  }),
  decote: z.strictObject({ celibataire: montant, couple: montant, taux }),
  seuil_recouvrement: montant,
};
const paliersAge = z.array(z.strictObject({ revenu_jusqu_a: montant, montant }));

export const parametresSchema = z.strictObject({
  annee: z.number().int(),
  annee_impot: z.number().int(),
  annee_revenus: z.number().int(),
  plafond_securite_sociale: z.strictObject({ annuel: montant, annuel_precedent: montant, bron }),
  smic: z.strictObject({ horaire: montant, mensuel: montant, bron }),
  cotisations: z.strictObject({
    vieillesse_plafonnee: taux,
    vieillesse_deplafonnee: taux,
    agirc_arrco: z.strictObject({ tranche_1: taux, tranche_2: taux }),
    ceg: z.strictObject({ tranche_1: taux, tranche_2: taux }),
    cet: taux,
    apec: taux,
    plafond_tranche_2: montant,
    plafond_apec: montant,
    bron,
  }),
  csg: z.strictObject({
    activite: z.strictObject({
      deductible: taux,
      non_deductible: taux,
      abattement: taux,
      abattement_plafond: montant,
      exoneration_mensuelle: montant,
      integralement_deductible: z.boolean(),
    }),
    retraite: z.strictObject({
      reduit: csgTaux,
      median: csgTaux,
      normal: csgTaux,
      seuils: z.strictObject({ reduit: seuil, median: seuil, normal: seuil }),
      casa: taux,
      maladie_complementaire: taux,
    }),
    crds: taux,
    bron,
  }),
  impot: z.strictObject({ ...regelsImpot, bron }),
  abattements: z.strictObject({
    salaires: z.strictObject({ taux, minimum: montant, maximum: montant }),
    pensions: z.strictObject({
      taux,
      minimum: montant,
      maximum: montant,
      maximum_non_imposables: montant,
      /** Regels over het inkomen van vorig jaar: bepaalt wie `maximum_non_imposables` krijgt. */
      test_non_imposables: z.strictObject({ ...regelsImpot, plus_de_65_ans: paliersAge, bron }),
    }),
    plus_de_65_ans: z.strictObject({
      age: z.number().int(),
      paliers: paliersAge,
    }),
    bron,
  }),
  familles: z.strictObject({
    bmaf: montant,
    age_limite: z.number().int(),
    allocations_familiales: z.strictObject({
      actif: z.boolean(),
      deux_enfants: taux,
      par_enfant_supplementaire: taux,
      plafonds: z.strictObject({ tranche_1: montant, tranche_2: montant, par_enfant: montant }),
      modulation: z.strictObject({ tranche_2: taux, tranche_3: taux }),
      majoration: z.strictObject({ age: z.number().int(), taux }),
    }),
    complement_familial: z.strictObject({
      actif: z.boolean(),
      enfants_minimum: z.number().int(),
      age_minimum: z.number().int(),
      taux_base: taux,
      taux_majore: taux,
      plafond: plafondFamille,
      plafond_majore: plafondFamille,
      revenu_minimum_deux_revenus: montant,
    }),
    rentree_scolaire: z.strictObject({
      actif: z.boolean(),
      plafond: z.strictObject({ base: montant, par_enfant: montant }),
      montants: z.array(z.strictObject({ age_de: z.number().int(), age_a: z.number().int(), taux })),
      minimum: montant,
    }),
    soutien_familial: z.strictObject({ taux }),
    bron,
  }),
  prime_activite: z.strictObject({
    montant_de_base: montant,
    majorations: z.strictObject({
      deuxieme_personne: taux,
      troisieme_personne: taux,
      quatrieme_personne_couple: taux,
      personne_supplementaire: taux,
    }),
    isole: z.strictObject({ age_enfant: z.number().int(), base: montant, par_enfant: montant }),
    part_revenus_activite: taux,
    bonification: z.strictObject({ seuil_heures: montant, plafond_heures: montant, taux }),
    forfait_logement: z.strictObject({ une_personne: taux, deux_personnes: taux, trois_personnes: taux }),
    forfait_soutien_familial: taux,
    enfants_comptes: z.boolean(),
    minimum_mensuel: montant,
    bron,
  }),
  per: z.strictObject({
    taux,
    plafond_en_pass: montant,
    minimum_en_pass: montant,
    age_limite: z.number().int(),
    bron,
  }),
  revenu_familial: z.strictObject({
    montant_mensuel: montant,
    montant_mensuel_3e: montant,
    age_limite: z.number().int(),
    bron,
  }),
});

export type Parametres = z.infer<typeof parametresSchema>;

export function valideerParametres(data: unknown, bestand = "parametres"): Parametres {
  const r = parametresSchema.safeParse(data);
  if (!r.success) throw new Error(formatteerFouten(r.error, bestand));
  return r.data;
}

/** Past wijzigingen toe op een kopie van de parameters en controleert het resultaat opnieuw tegen het schema. */
export function appliquer(p: Parametres, wijzigingen: readonly Wijziging[], bron = "scenario"): Parametres {
  if (wijzigingen.length === 0) return p;
  return valideerParametres(pasWijzigingenToe(p, wijzigingen), bron);
}
