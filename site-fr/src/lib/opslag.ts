import { foyerSchema, type Foyer } from "@box1lab/engine-fr";

/* De ingevulde situatie blijft in de browser: voor dit tabblad, en alleen op verzoek ook op dit apparaat. */

const SLEUTEL = "box1lab-fr.foyer.v1";

function lees(opslag: () => Storage): Foyer | null {
  try {
    const r = foyerSchema.safeParse(JSON.parse(opslag().getItem(SLEUTEL) ?? "null"));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

function zet(opslag: () => Storage, f: Foyer | null): void {
  try {
    if (f) opslag().setItem(SLEUTEL, JSON.stringify(f));
    else opslag().removeItem(SLEUTEL);
  } catch {
    /* geen opslag beschikbaar */
  }
}

export function leesFoyer(): { foyer: Foyer; surAppareil: boolean } | null {
  const appareil = lees(() => localStorage);
  if (appareil) return { foyer: appareil, surAppareil: true };
  const onglet = lees(() => sessionStorage);
  return onglet ? { foyer: onglet, surAppareil: false } : null;
}

export function bewaarFoyer(f: Foyer, surAppareil: boolean): void {
  zet(() => sessionStorage, f);
  zet(() => localStorage, surAppareil ? f : null);
}

export function wisFoyer(): void {
  zet(() => sessionStorage, null);
  zet(() => localStorage, null);
}

/** Beginsituatie van het formulier: een voorbeeld. */
export const EXEMPLE: Foyer = foyerSchema.parse({
  adultes: [{ age: 39, situation: "salarie", brut: 30000 }],
});
