/*
 * Wat de pagina van een doorrekening op de hele bevolking nodig heeft: alleen de samenvattingen, niet de resultaten
 * per huishouden. Gebruikt door de rekenwerker (Scenariolab) en tijdens de build (verkiezingen).
 */
import {
  belastingPerDeciel,
  type Armoede,
  type Basis,
  type BelastingPerDeciel,
  type DecielEffect,
  type PostId,
  type simuleer,
} from "@box1lab/engine";

export interface UitkomstSamenvatting {
  posten: Record<PostId, number>;
  saldoMld: number;
  armoede: Armoede;
  gini: number;
  decielen: DecielEffect[];
  /** Per indeling uit `indelingen(params)` het effect per groep (D-094). */
  groepen: DecielEffect[][];
  winnaars: number[];
  /** Box 1 en box 3 per inkomensgroep in het scenario (D-080). */
  belasting: BelastingPerDeciel;
}

export interface BasisSamenvatting {
  aantal: number;
  /** Aantal volwassenen in de nagebootste bevolking (wie een basisinkomen zou krijgen). */
  volwassenen: number;
  armoede: Armoede;
  gini: number;
  /** Gestandaardiseerd besteedbaar inkomen per huishouden, voor "je plek in Nederland". */
  gestandaardiseerd: number[];
  persoonsgewichten: number[];
  /** Box 1 en box 3 per inkomensgroep nu (D-080). */
  belasting: BelastingPerDeciel;
}

export function samenvatUitkomst(b: Basis, u: ReturnType<typeof simuleer>): UitkomstSamenvatting {
  return {
    posten: u.posten,
    saldoMld: u.saldoMld,
    armoede: u.armoede,
    gini: u.gini,
    decielen: u.decielen,
    groepen: u.groepen,
    winnaars: u.winnaars,
    belasting: belastingPerDeciel(b, u.resultaten),
  };
}

export function samenvatBasis(b: Basis): BasisSamenvatting {
  return {
    aantal: b.populatie.length,
    volwassenen: b.volwassenen,
    armoede: b.armoede,
    gini: b.gini,
    gestandaardiseerd: b.resultaten.map((r) => r.besteedbaar / r.equivalentie),
    persoonsgewichten: b.persoonsgewichten,
    belasting: belastingPerDeciel(b),
  };
}
