import type { Langue } from "./langue.ts";

const LOCALE = { fr: "fr-FR", en: "en-GB" } as const;
const geenMinNul = (x: number, cijfers: number) => Number(x.toFixed(cijfers)) + 0;

export function euro(x: number, l: Langue, decimalen = 0): string {
  return new Intl.NumberFormat(LOCALE[l], {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: decimalen,
    maximumFractionDigits: decimalen,
  }).format(geenMinNul(x, decimalen));
}

export function euroSigne(x: number, l: Langue): string {
  const r = geenMinNul(x, 0);
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${euro(Math.abs(r), l)}`;
}

export function pourcent(x: number, l: Langue, decimalen = 0): string {
  return new Intl.NumberFormat(LOCALE[l], {
    style: "percent",
    minimumFractionDigits: 0,
    maximumFractionDigits: decimalen,
  }).format(geenMinNul(x, 6));
}

export function nombre(x: number, l: Langue): string {
  return new Intl.NumberFormat(LOCALE[l], { maximumFractionDigits: 2 }).format(x);
}

/** Dubbele punt: in het Frans met een vaste spatie ervoor. */
export const deuxPoints = (l: Langue): string => (l === "fr" ? "\u00a0: " : ": ");

export function date(iso: string, l: Langue): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString(LOCALE[l], {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
