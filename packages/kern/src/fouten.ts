import type { z } from "zod";

/** Schemafouten als leesbare regels: bestand, plek en wat er mis is. */
export function formatteerFouten(error: z.ZodError, bestand = "parameters"): string {
  return error.issues
    .map((i) => `${bestand}: ${i.path.length ? i.path.join(".") : "(bestand)"} — ${i.message}`)
    .join("\n");
}
