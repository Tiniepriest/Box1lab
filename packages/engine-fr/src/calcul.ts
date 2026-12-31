import { estCouple, estParentIsole, type Foyer } from "./foyer.ts";
import type { Parametres } from "./schema.ts";
import {
  retenuesRetraite,
  retenuesSalaire,
  tauxRetraite,
  TAUX_RETRAITE,
  type Retenues,
  type TauxRetraite,
} from "./regels/cotisations.ts";
import { calculerImpot, nombreDeParts, type Impot, type ReglesImpot } from "./regels/impot.ts";
import {
  allocationsFamiliales,
  complementFamilial,
  rentreeScolaire,
  revenuFamilial,
  soutienFamilial,
} from "./regels/familles.ts";
import { primeActivite } from "./regels/prime-activite.ts";
import { deductionPer } from "./regels/per.ts";

/** Bedragen per jaar in euro, niet afgerond. */
export interface Resultat {
  brut: number;
  cotisations: number;
  /** CSG en CRDS samen. */
  csgCrds: number;
  /** Netto loon en pensioen vóór inkomstenbelasting. */
  netAvantImpot: number;
  impot: Impot;
  /** Toeslagen na aftrek van CRDS. */
  prestations: {
    allocationsFamiliales: number;
    complementFamilial: number;
    rentreeScolaire: number;
    soutienFamilial: number;
    primeActivite: number;
    revenuFamilial: number;
  };
  totalPrestations: number;
  /** Wat je overhoudt: netto, min belasting, plus toeslagen. De inleg op een PER is hier niet afgetrokken. */
  disponible: number;
  revenuImposable: number;
  revenuFiscalReference: number;
  /** Aftrekbare PER-inleg, na de grens. */
  perDeduit: number;
  parAdulte: Retenues[];
  tauxRetraite: TauxRetraite;
}

function fiscal(f: Foyer, retenues: readonly Retenues[], p: Parametres) {
  const a = p.abattements;
  const couple = estCouple(f);
  const salaires = f.adultes.map((x, i) => {
    const imp = x.situation === "salarie" ? retenues[i]!.imposable : 0;
    const aftrek = Math.min(
      imp,
      Math.max(a.salaires.minimum, Math.min(a.salaires.maximum, a.salaires.taux * imp)),
    );
    return imp - aftrek;
  });
  const pensions = f.adultes.map((x, i) => (x.situation === "retraite" ? retenues[i]!.imposable : 0));
  const aftrekPensioen = (maximum: number) =>
    Math.min(
      maximum,
      pensions.reduce((s, x) => s + Math.min(x, Math.max(a.pensions.minimum, a.pensions.taux * x)), 0),
    );
  const bereken = (
    maximum: number,
    regles: ReglesImpot = p.impot,
    paliers: Parametres["abattements"]["plus_de_65_ans"]["paliers"] = a.plus_de_65_ans.paliers,
  ) => {
    const categoriel = [...salaires, ...pensions].reduce((s, x) => s + x, 0) - aftrekPensioen(maximum);
    const per = deductionPer(f, salaires, p);
    const na = Math.max(0, categoriel - per);
    const ouderen = f.adultes.filter((x) => x.age >= a.plus_de_65_ans.age).length;
    const stap = paliers.find((t) => na <= t.revenu_jusqu_a);
    const imposable = Math.max(0, na - ouderen * (stap?.montant ?? 0));
    return {
      categoriel,
      per: Math.min(per, categoriel),
      imposable,
      // De PER-inleg telt gewoon mee in het revenu fiscal de référence.
      rfr: imposable + Math.min(per, categoriel),
      impot: calculerImpot(imposable, couple, f.enfants.length, regles),
    };
  };
  const nieuw = bereken(a.pensions.maximum);
  if (!pensions.some((x) => x > 0)) return nieuw;
  // Wie over het inkomen van vorig jaar geen belasting betaalde, houdt de oude aftrek (loi 2026-1330, art. 7, II).
  // We nemen aan dat het inkomen gelijk bleef. De toets volgt de regels van vorig jaar, ook in een scenario.
  const oudMaximum = Math.max(a.pensions.maximum, a.pensions.maximum_non_imposables);
  const vorigJaar = a.pensions.test_non_imposables;
  return bereken(oudMaximum, vorigJaar, vorigJaar.plus_de_65_ans).impot.impot === 0
    ? bereken(oudMaximum)
    : nieuw;
}

export function calculer(f: Foyer, p: Parametres): Resultat {
  const couple = estCouple(f);
  const parts = nombreDeParts(couple, f.enfants.length, p.impot);
  const metTarief = (t: TauxRetraite) =>
    f.adultes.map((x) =>
      x.situation === "salarie"
        ? retenuesSalaire(x, p)
        : retenuesRetraite(x.situation === "retraite" ? x : { brut: 0, complementaire: 0 }, t, p),
    );
  // Het CSG-tarief op pensioen hangt af van het revenu fiscal de référence, en dat weer een beetje van de CSG.
  // We nemen het laagste tarief dat bij zijn eigen uitkomst past.
  const heeftPensioen = f.adultes.some((x) => x.situation === "retraite" && x.brut > 0);
  const tarief = heeftPensioen
    ? TAUX_RETRAITE.find(
        (t) =>
          TAUX_RETRAITE.indexOf(tauxRetraite(fiscal(f, metTarief(t), p).rfr, parts, p)) <=
          TAUX_RETRAITE.indexOf(t),
      )!
    : "exonere";
  const retenues = metTarief(tarief);
  const fi = fiscal(f, retenues, p);

  const som = (g: (r: Retenues) => number) => retenues.reduce((s, r) => s + g(r), 0);
  const isole = estParentIsole(f);
  const cf = p.familles.complement_familial;
  const deuxRevenus =
    couple &&
    f.adultes.every(
      (x, i) =>
        x.situation === "salarie" &&
        retenues[i]!.imposable * (1 - p.abattements.salaires.taux) >= cf.revenu_minimum_deux_revenus,
    );
  const af = allocationsFamiliales(f.enfants, fi.categoriel, p);
  const cfam = complementFamilial(f.enfants, fi.categoriel, deuxRevenus || isole, p);
  const krijgtAsf = isole && f.soutienFamilial;
  const prime = primeActivite(
    {
      couple,
      enfants: f.enfants,
      salairesNets: f.adultes.map((x, i) => (x.situation === "salarie" ? retenues[i]!.net : 0)),
      autresRevenus:
        som((r) => r.net) -
        f.adultes.reduce((s, x, i) => s + (x.situation === "salarie" ? retenues[i]!.net : 0), 0),
      prestations: Math.min(af.base, af.total) + (cfam.total > 0 ? cfam.base : 0),
      enfantsSoutienFamilial: krijgtAsf && p.prime_activite.enfants_comptes ? f.enfants.length : 0,
      logementSansCharge: f.logementSansCharge,
    },
    p,
  );
  const naCrds = (x: number) => x * (1 - p.csg.crds);
  const prestations = {
    allocationsFamiliales: naCrds(af.total),
    complementFamilial: naCrds(cfam.total),
    rentreeScolaire: naCrds(rentreeScolaire(f.enfants, fi.categoriel, p)),
    soutienFamilial: krijgtAsf ? naCrds(soutienFamilial(f.enfants.length, p)) : 0,
    primeActivite: naCrds(prime),
    revenuFamilial: revenuFamilial(f.enfants, p),
  };
  const totalPrestations = Object.values(prestations).reduce((s, x) => s + x, 0);
  const net = som((r) => r.net);
  return {
    brut: som((r) => r.brut),
    cotisations: som((r) => r.cotisations),
    csgCrds: som((r) => r.csgDeductible + r.csgNonDeductible + r.crds),
    netAvantImpot: net,
    impot: fi.impot,
    prestations,
    totalPrestations,
    disponible: net - fi.impot.impot + totalPrestations,
    revenuImposable: fi.imposable,
    revenuFiscalReference: fi.rfr,
    perDeduit: fi.per,
    parAdulte: retenues,
    tauxRetraite: tarief,
  };
}

/** Wat blijft er over van € `extra` bruto meer voor de eerste volwassene met inkomen? Fractie die verdwijnt. */
export function tauxMarginal(f: Foyer, p: Parametres, extra = 100): number {
  const i = Math.max(
    0,
    f.adultes.findIndex((x) => x.situation !== "sans"),
  );
  const meer: Foyer = {
    ...f,
    adultes: f.adultes.map((x, j) => (j === i ? { ...x, brut: x.brut + extra } : x)),
  };
  return 1 - (calculer(meer, p).disponible - calculer(f, p).disponible) / extra;
}

export interface PointCourbe {
  brut: number;
  net: number;
  disponible: number;
}

/** Netto en besteedbaar bij oplopend bruto van de eerste volwassene. */
export function courbe(f: Foyer, p: Parametres, tot: number, stap: number): PointCourbe[] {
  const uit: PointCourbe[] = [];
  for (let brut = 0; brut <= tot; brut += stap) {
    const r = calculer({ ...f, adultes: f.adultes.map((x, j) => (j === 0 ? { ...x, brut } : x)) }, p);
    uit.push({ brut, net: r.netAvantImpot, disponible: r.disponible });
  }
  return uit;
}
