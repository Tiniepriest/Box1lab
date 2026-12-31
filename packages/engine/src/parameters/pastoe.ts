import { pasWijzigingenToe, type Wijziging } from "@box1lab/kern";
import { valideerParameters, type Parameters } from "./schema.ts";

/** Past wijzigingen toe op een kopie van de parameters en controleert het resultaat opnieuw tegen het schema. */
export function pasToe(params: Parameters, wijzigingen: readonly Wijziging[], bron = "scenario"): Parameters {
  if (wijzigingen.length === 0) return params;
  return valideerParameters(pasWijzigingenToe(params, wijzigingen), bron);
}
