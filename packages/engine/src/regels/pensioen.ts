import type { Parameters } from "../parameters/schema.ts";

/** Hoe een pensioenfonds het werknemersdeel van de premie berekent. */
export interface PensioenRegeling {
  /** Werknemersdeel, in procent van het loon tussen franchise en aftoppingsgrens. */
  werknemer: number;
  franchise: number;
  aftoppingsgrens: number;
}

/**
 * Werknemersdeel van de pensioenpremie per jaar volgens een regeling: een percentage van het pensioengevend loon
 * tussen de franchise en de aftoppingsgrens. Ook voor de rekenhulp op "Jouw situatie" (D-102).
 */
export function pensioenpremieUitRegeling(loon: number, r: PensioenRegeling): number {
  return (Math.max(0, Math.min(loon, r.aftoppingsgrens) - r.franchise) * r.werknemer) / 100;
}

/**
 * Standaard werknemersdeel van de pensioenpremie per jaar: de regeling uit de parameters (`pensioenpremie`). De
 * premie wordt ingehouden op het brutoloon en verlaagt het fiscale loon.
 */
export function standaardPensioenpremie(loon: number, p: Parameters): number {
  return pensioenpremieUitRegeling(loon, p.pensioenpremie);
}
