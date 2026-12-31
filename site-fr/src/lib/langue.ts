import { fr } from "../i18n/fr.ts";
import { en } from "../i18n/en.ts";

export type Langue = "fr" | "en";
export const LANGUES: readonly Langue[] = ["fr", "en"];

/** Alle vaste teksten. Engels heeft precies dezelfde sleutels als Frans; TypeScript controleert dat. */
export const textes = (l: Langue): typeof fr => (l === "en" ? en : fr);

/** Adres van een pagina in een taal. Frans staat in de hoofdmap, Engels onder /en. */
export function chemin(l: Langue, page = ""): string {
  const basis = import.meta.env.BASE_URL.replace(/\/$/, "");
  return [basis, l === "en" ? "en" : "", page].filter((x, i) => i === 0 || x).join("/") + (page ? "" : "/");
}

/** Voor getStaticPaths: elke pagina bestaat in beide talen. */
export const cheminsLangues = () => [
  { params: { lang: undefined }, props: { langue: "fr" as Langue } },
  { params: { lang: "en" }, props: { langue: "en" as Langue } },
];
