import { z } from "zod";
import type { Parameters } from "../parameters/schema.ts";
import { wijzigingSchema, type Wijziging } from "@box1lab/kern";
import { pasToe } from "../parameters/pastoe.ts";

/*
 * Deelbare scenariocode: de lijst wijzigingen als base64url-JSON, voor achter een # in de link.
 * Omdat een scenario alleen verschillen bevat, blijft een gedeelde link werken na een nieuw parameterjaar,
 * zolang de parameters met dezelfde naam blijven bestaan.
 */

/**
 * `b` (optioneel): de wijzigingen staan op het basispad van deze verkiezing in plaats van op het huidige jaar
 * (fase 53, D-121). Oude links zonder `b` blijven werken.
 */
const codeSchema = z.strictObject({
  v: z.literal(1),
  w: z.array(wijzigingSchema),
  b: z.string().min(1).optional(),
});

/** Instellingen die het lab niet meer kent (D-100). Een oude link opent dan zonder die instelling. */
const VERVALLEN = new Set(["box1.negatieveBelasting"]);

function naarBase64Url(tekst: string): string {
  const bytes = new TextEncoder().encode(tekst);
  let binair = "";
  for (const b of bytes) binair += String.fromCharCode(b);
  return btoa(binair).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function vanBase64Url(code: string): string {
  let b64 = code.trim().replace(/^#/, "").replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) b64 += "=";
  const binair = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(binair, (c) => c.charCodeAt(0)));
}

export function codeerScenario(wijzigingen: readonly Wijziging[], basis?: string): string {
  return naarBase64Url(JSON.stringify(basis ? { v: 1, w: wijzigingen, b: basis } : { v: 1, w: wijzigingen }));
}

/**
 * Op welke basis een scenariocode rekent: het id van een verkiezing (het basispad daarvan) of null voor het huidige
 * jaar. Ook null bij een kapotte code; `decodeerScenario` meldt dan wat er mis is.
 */
export function basisVanScenario(code: string): string | null {
  try {
    const r = codeSchema.safeParse(JSON.parse(vanBase64Url(code)));
    return r.success ? (r.data.b ?? null) : null;
  } catch {
    return null;
  }
}

/**
 * Leest een scenariocode en controleert hem tegen de parameters.
 * Gooit een fout met een leesbare melding als de code kapot is of een onbekende parameter bevat.
 */
export function decodeerScenario(code: string, params: Parameters): Wijziging[] {
  let data: unknown;
  try {
    data = JSON.parse(vanBase64Url(code));
  } catch (e) {
    throw new Error("Deze scenariocode is niet leesbaar.", { cause: e });
  }
  const r = codeSchema.safeParse(data);
  if (!r.success) throw new Error("Deze scenariocode heeft een onbekend formaat.");
  const w = r.data.w.filter((x) => !VERVALLEN.has(x.parameter));
  pasToe(params, w, "scenariocode");
  return w;
}
