/*
 * De landversies van de site, op één plek: voor de landkeuze onderaan elke pagina (D-123).
 * Een nieuw land toevoegen is één regel hier.
 */
export interface Land {
  code: string;
  /** In de taal van het land zelf. */
  naam: string;
  /** Taal van de startpagina. */
  taal: string;
  /** Map onder het adres van de Nederlandse site; leeg voor Nederland. */
  map: string;
}

export const LANDEN: readonly Land[] = [
  { code: "nl", naam: "Nederland", taal: "nl", map: "" },
  { code: "fr", naam: "France", taal: "fr", map: "france/" },
];
