/*
 * Naam en adres van de Franse site, op één plek. De eigenaar koos de naam op 1 januari 2027 (D-124). Geen eigen domein: de site blijft op GitHub Pages (D-125).
 */
export const SITE = {
  nom: "OpenTaxLab",
  origine: "https://tiniepriest.github.io",
  base: "/Box1lab/france",
  /** Staat de site open voor zoekmachines? Bij false krijgt elke pagina `noindex`. */
  enLigne: true,
  depot: "https://github.com/Tiniepriest/Box1lab",
} as const;
