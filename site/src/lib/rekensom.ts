import { overVanInkomen, type Resultaat } from "@box1lab/engine";

/*
 * De rekensom bovenaan "Jouw situatie" (D-113): bruto − belasting − pensioenpremie + toeslagen = wat je overhoudt.
 * Alleen opmaak van wat de engine uitrekent. De bedragen zijn afgerond op hele euro's, zo dat de som klopt.
 */

/** Een term van de som. `waarde` is wat hij bijdraagt: positief telt op, negatief gaat eraf. */
export type Term = { label: string; waarde: number };

/** "Toeslagen", "Kinderbijslag" of "Toeslagen en kinderbijslag". */
export function toeslagenNaam(r: Resultaat): string {
  if (r.kinderbijslag <= 0) return "Toeslagen";
  return r.toeslagen > 0 ? "Toeslagen en kinderbijslag" : "Kinderbijslag";
}

/**
 * De termen en de uitkomst, per jaar (`deler` 1) of per maand (`deler` 12). Het verschil door afronding gaat in
 * de belasting, of als die er niet is in de eerste term, zodat de som op het scherm altijd klopt.
 */
export function rekensom(
  r: Resultaat,
  deler: 1 | 12,
  alleenBijstand: boolean,
): { termen: Term[]; uitkomst: number } {
  const rond = (v: number) => Math.round(v / deler);
  const uitkomst = rond(overVanInkomen(r));
  const belasting = r.belasting + r.zvw;
  const termen: Term[] = [];
  let plug = 0;

  if (alleenBijstand) {
    // De gemeente betaalt de belasting over de bijstand: we tonen wat je netto krijgt.
    termen.push({ label: "Bijstand", waarde: rond(r.bruto - belasting) });
  } else {
    termen.push({ label: "Bruto", waarde: rond(r.bruto) });
    if (rond(belasting) !== 0) {
      plug = termen.length;
      termen.push({ label: "Belasting", waarde: -rond(belasting) });
    }
  }
  if (rond(r.pensioenpremie) > 0) termen.push({ label: "Pensioenpremie", waarde: -rond(r.pensioenpremie) });
  const toeslagen = r.toeslagen + r.kinderbijslag;
  if (rond(toeslagen) > 0) termen.push({ label: toeslagenNaam(r), waarde: rond(toeslagen) });
  if (rond(r.basisinkomen) > 0) termen.push({ label: "Basisinkomen", waarde: rond(r.basisinkomen) });

  const som = termen.reduce((s, t) => s + t.waarde, 0);
  termen[plug]!.waarde += uitkomst - som;
  return { termen, uitkomst };
}
