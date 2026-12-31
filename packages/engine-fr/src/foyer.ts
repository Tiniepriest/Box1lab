import { z } from "zod";

/** Hoogste bedrag per persoon in het formulier. Daarboven gelden extra heffingen (CEHR, CDHR) die we niet rekenen. */
export const BRUT_MAXIMUM = 250_000;

export const adulteSchema = z.strictObject({
  age: z.number().int().min(18).max(110),
  /** "salarie": loon in de privésector. "retraite": pensioen. "sans": geen eigen inkomen. */
  situation: z.enum(["salarie", "retraite", "sans"]),
  /** Bruto per jaar (loon of pensioen). */
  brut: z.number().min(0).max(BRUT_MAXIMUM),
  /** Leidinggevende of hoger personeel (statut cadre); alleen bij loon. */
  cadre: z.boolean().default(false),
  /** Deel van het pensioen uit het aanvullende stelsel, bruto per jaar. */
  complementaire: z.number().min(0).max(BRUT_MAXIMUM).default(0),
  /** Inleg op een PER per jaar. */
  per: z.number().min(0).max(BRUT_MAXIMUM).default(0),
});

export const foyerSchema = z.strictObject({
  /** Eén volwassene, of twee die samen aangifte doen (getrouwd of PACS). */
  adultes: z.array(adulteSchema).min(1).max(2),
  /** Leeftijden van kinderen ten laste. */
  enfants: z.array(z.number().int().min(0).max(19)).max(8).default([]),
  /** Eigen woning zonder lening, of gratis wonen: telt als inkomen voor de prime d'activité. */
  logementSansCharge: z.boolean().default(false),
  /** Alleenstaande ouder die geen alimentatie krijgt en daarom allocation de soutien familial. */
  soutienFamilial: z.boolean().default(false),
});

export type Adulte = z.infer<typeof adulteSchema>;
export type Foyer = z.infer<typeof foyerSchema>;

export const estCouple = (f: Foyer): boolean => f.adultes.length === 2;
export const estParentIsole = (f: Foyer): boolean => !estCouple(f) && f.enfants.length > 0;
