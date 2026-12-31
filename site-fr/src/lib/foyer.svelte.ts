import { untrack } from "svelte";
import type { Foyer } from "@box1lab/engine-fr";
import { bewaarFoyer, EXEMPLE, leesFoyer, wisFoyer } from "./opslag.ts";

const kopie = (f: Foyer): Foyer => JSON.parse(JSON.stringify(f)) as Foyer;

/**
 * De situatie van de bezoeker, gedeeld tussen de pagina's via de browseropslag. Op de server en bij het eerste tekenen
 * staat er een voorbeeld; daarna komt de bewaarde situatie erin.
 */
export function maakFoyer() {
  let foyer = $state<Foyer>(kopie(EXEMPLE));
  let surAppareil = $state(false);
  let exemple = $state(true);
  let geladen = $state(false);

  $effect(() => {
    untrack(() => {
      const b = leesFoyer();
      if (b) {
        foyer = b.foyer;
        surAppareil = b.surAppareil;
        exemple = false;
      }
      geladen = true;
    });
  });
  $effect(() => {
    const nu = JSON.stringify(foyer);
    const keuze = surAppareil;
    if (!geladen) return;
    untrack(() => {
      if (exemple && nu === JSON.stringify(EXEMPLE) && !keuze) return;
      exemple = false;
      bewaarFoyer(JSON.parse(nu) as Foyer, keuze);
    });
  });

  return {
    get foyer() {
      return foyer;
    },
    set foyer(f: Foyer) {
      foyer = f;
    },
    get surAppareil() {
      return surAppareil;
    },
    set surAppareil(x: boolean) {
      surAppareil = x;
    },
    get exemple() {
      return exemple;
    },
    effacer() {
      exemple = true;
      surAppareil = false;
      foyer = kopie(EXEMPLE);
      wisFoyer();
    },
  };
}
