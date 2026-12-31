import type { Foyer } from "../foyer.ts";
import type { Parametres } from "../schema.ts";

/*
 * Aftrek van de inleg op een PER. De ruimte is per persoon 10% van het inkomen uit werk na de aftrek van 10%, met een
 * minimum en maximum. Partners die samen aangifte doen, mogen elkaars ruimte gebruiken. We nemen aan dat het inkomen
 * van vorig jaar hetzelfde was, en dat er geen ruimte over is van eerdere jaren.
 */

export function plafondsPer(f: Foyer, salairesApresAbattement: readonly number[], p: Parametres): number[] {
  const x = p.per;
  const pass = p.plafond_securite_sociale.annuel_precedent;
  return f.adultes.map((a, i) =>
    a.age >= x.age_limite
      ? 0
      : Math.max(
          x.minimum_en_pass * pass,
          x.taux * Math.min(salairesApresAbattement[i] ?? 0, x.plafond_en_pass * pass),
        ),
  );
}

export function deductionPer(f: Foyer, salairesApresAbattement: readonly number[], p: Parametres): number {
  const inleg = f.adultes.reduce((s, a) => s + (a.age >= p.per.age_limite ? 0 : a.per), 0);
  const ruimte = plafondsPer(f, salairesApresAbattement, p).reduce((s, x) => s + x, 0);
  return Math.min(inleg, ruimte);
}
