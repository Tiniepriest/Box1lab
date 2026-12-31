/*
 * Verkiezingen tijdens de build: partijen inlezen (alleen gepubliceerd, tenzij in een previewbuild) en het
 * macrobeeld per partij uitrekenen op de volledige populatie.
 */
import {
  alsWijzigingen,
  belastingPerDeciel,
  giniWereldPlek,
  maakBasis,
  pasToe,
  partijWijzigingen,
  simuleer,
  type Basis,
  type BelastingPerDeciel,
  type Parameters,
  type Partij,
  type Verkiezing,
  type Wijziging,
} from "@box1lab/engine";
import { laadParameters, laadPopulatie, laadVerkiezing, laadVerkiezingen } from "@box1lab/engine/node";
import { basis } from "./basis.ts";
import { JAAR, giniLanden, kalibratie, params } from "./data.ts";
import { samenvatUitkomst, type UitkomstSamenvatting } from "./samenvatting.ts";

export const PREVIEW = import.meta.env.PUBLIC_VERKIEZINGEN_PREVIEW === "1";

export interface Macro {
  saldoMld: number;
  armoede: number;
  armoedeNu: number;
  gini: number;
  giniNu: number;
  /** Plek van Nederland in de wereld op de Gini (1 = gelijkst), nu en met het plan, van `landen` landen. */
  giniPlek: number;
  giniPlekNu: number;
  landen: number;
  decielen: number[];
  /** Alles wat het Scenariolab van een doorrekening laat zien, tegen het basispad (fase 52). */
  uitkomst: UitkomstSamenvatting;
}

export interface VerkiezingData {
  verkiezing: Verkiezing;
  /** Parameters van het basispad. */
  params: Parameters;
  partijen: Partij[];
  macro: Record<string, Macro>;
  /** Het basispad zelf: geen verschillen, wel de armoede, de Gini en de belasting per inkomensgroep. */
  basispad: { macro: Macro; belasting: BelastingPerDeciel; aantal: number };
}

/**
 * Basispad in een ander jaar dan de site (bijvoorbeeld het Belastingplan van volgend jaar): de regels van dat jaar
 * op de huidige nagebootste bevolking, zolang er voor dat jaar geen eigen kalibratie is (D-063).
 */
function basisVoor(jaar: number): { p: Parameters; b: Basis } {
  if (jaar === JAAR) return { p: params, b: basis };
  const p = laadParameters(jaar);
  return { p, b: maakBasis(p, laadPopulatie(JAAR).huishoudens, kalibratie) };
}

export function verkiezingData(id: string): VerkiezingData {
  const { verkiezing, partijen, params: basispad } = laadVerkiezing(id, PREVIEW);
  const { p: jaarParams, b: jaarBasis } = basisVoor(verkiezing.basispad.jaar);
  // Beleid dat al vastlag voor de kabinetsperiode: een eigen basis (D-115).
  const eigen = verkiezing.basispad.wijzigingen.length > 0;
  const basisParams = eigen ? basispad : jaarParams;
  const b = eigen ? maakBasis(basispad, laadPopulatie(JAAR).huishoudens, kalibratie) : jaarBasis;
  const cijfers = (scenario: Parameters): Macro => {
    const u = simuleer(b, scenario);
    const plek = giniWereldPlek(giniLanden, u.gini, b.gini);
    return {
      saldoMld: u.saldoMld,
      armoede: u.armoede.personen,
      armoedeNu: b.armoede.personen,
      gini: u.gini,
      giniNu: b.gini,
      giniPlek: plek.plek,
      giniPlekNu: giniWereldPlek(giniLanden, b.gini, b.gini).plek,
      landen: plek.van,
      decielen: u.decielen.map((d) => d.relatief),
      uitkomst: samenvatUitkomst(b, u),
    };
  };
  const macro = Object.fromEntries(
    partijen.map((p) => [p.id, cijfers(pasToe(basisParams, partijWijzigingen(p)))]),
  );
  const zonder = {
    macro: cijfers(basisParams),
    belasting: belastingPerDeciel(b),
    aantal: b.populatie.length,
  };
  return { verkiezing, params: basisParams, partijen, macro, basispad: zonder };
}

/** Alleen verkiezingen met iets om te laten zien: een test met enkel concepten staat niet op de gewone site (D-115). */
export const verkiezingIds = laadVerkiezingen().filter((id) => {
  const { verkiezing, partijen } = laadVerkiezing(id, PREVIEW);
  return verkiezing.aangenomen || partijen.length > 0;
});

/** Een verkiezing zoals het Scenariolab haar kan openen (fase 53, D-121). */
export interface LabVerkiezing {
  id: string;
  naam: string;
  /** Het jaar waarvan het basispad de regels neemt. */
  jaar: number;
  /** Parameters van het basispad: daartegen rekent het lab als je een partij kiest. */
  params: Parameters;
  partijen: {
    id: string;
    naam: string;
    wijzigingen: Wijziging[];
    /** Per maatregel de omschrijving en de parameters, om te zeggen wat je niet met een knop kunt instellen. */
    maatregelen: { omschrijving: string; parameters: string[] }[];
  }[];
}

/**
 * Verkiezingen met echte partijen (geen akkoord, geen voorbeeld) die het Scenariolab als voorstel aanbiedt. Het
 * basispad volgt dezelfde regel als op de verkiezingenpagina.
 */
export const labVerkiezingen: LabVerkiezing[] = verkiezingIds.flatMap((id) => {
  const { verkiezing, partijen, params: basispad } = laadVerkiezing(id, PREVIEW);
  if (verkiezing.soort === "akkoord" || verkiezing.fictief || partijen.length === 0) return [];
  const jaar = verkiezing.basispad.jaar;
  const p =
    verkiezing.basispad.wijzigingen.length > 0 ? basispad : jaar === JAAR ? params : laadParameters(jaar);
  return [
    {
      id,
      naam: verkiezing.menu ?? verkiezing.naam,
      jaar,
      params: p,
      partijen: partijen.map((x) => ({
        id: x.id,
        naam: x.naam,
        wijzigingen: partijWijzigingen(x),
        maatregelen: x.maatregelen.map((m) => ({
          omschrijving: m.omschrijving,
          parameters: alsWijzigingen(m).map((w) => w.parameter),
        })),
      })),
    },
  ];
});
