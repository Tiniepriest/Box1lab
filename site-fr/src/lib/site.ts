/*
 * Naam en adres van de Franse site, op één plek. De eigenaar koos de naam op 1 januari 2027 (D-124); het domein volgt nog.
 */
export const SITE = {
  nom: "OpenTaxLab",
  origine: "https://tiniepriest.github.io",
  base: "/Box1lab/france",
  /** Pas op true bij de echte lancering. Tot dan vragen we zoekmachines om de site over te slaan. */
  enLigne: false,
  depot: "https://github.com/Tiniepriest/Box1lab",
} as const;
