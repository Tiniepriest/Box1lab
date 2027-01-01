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
  type Kalibratie,
  type BelastingPerDeciel,
  type Parameters,
  type Partij,
  type Verkiezing,
  type Wijziging,
} from "@box1lab/engine";
import {
  kalibratieJaren,
  laadKalibratie,
  laadParameters,
  laadPopulatie,
  laadVerkiezing,
  laadVerkiezingen,
} from "@box1lab/engine/node";
import { basis } from "./basis.ts";
import { JAAR, giniLanden, kalibratie, params, vorigJaar } from "./data.ts";
import { pad } from "./pad.ts";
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
 * Het jaar van de nagebootste bevolking en de kalibratie voor een basispad: die van het eigen jaar als die er is
 * (de verkiezing van 2025 rekent ook na de jaarovergang met die van 2026, D-125), anders die van de site (het
 * Belastingplan van volgend jaar, D-063).
 */
export function bevolkingsjaar(jaar: number): number {
  return kalibratieJaren().includes(jaar) ? jaar : JAAR;
}

const bevolkingen = new Map<number, { huishoudens: Basis["populatie"]; kalibratie: Kalibratie }>();
function bevolking(jaar: number) {
  const j = bevolkingsjaar(jaar);
  let b = bevolkingen.get(j);
  if (!b) {
    b = {
      huishoudens: laadPopulatie(j).huishoudens,
      kalibratie: j === JAAR ? kalibratie : laadKalibratie(j),
    };
    bevolkingen.set(j, b);
  }
  return b;
}

/** Basispad in een ander jaar dan de site: de regels van dat jaar, op de bevolking van `bevolkingsjaar`. */
function basisVoor(jaar: number): { p: Parameters; b: Basis } {
  if (jaar === JAAR) return { p: params, b: basis };
  const p = laadParameters(jaar);
  const { huishoudens, kalibratie: k } = bevolking(jaar);
  return { p, b: maakBasis(p, huishoudens, k) };
}

export function verkiezingData(id: string): VerkiezingData {
  const { verkiezing, partijen, params: basispad } = laadVerkiezing(id, PREVIEW);
  const { p: jaarParams, b: jaarBasis } = basisVoor(verkiezing.basispad.jaar);
  // Beleid dat al vastlag voor de kabinetsperiode: een eigen basis (D-115).
  const eigen = verkiezing.basispad.wijzigingen.length > 0;
  const basisParams = eigen ? basispad : jaarParams;
  const bev = bevolking(verkiezing.basispad.jaar);
  const b = eigen ? maakBasis(basispad, bev.huishoudens, bev.kalibratie) : jaarBasis;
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

/**
 * Het aangenomen plan van dit jaar, nu het geldt (D-125): de pagina laat zien wat er veranderde ten opzichte van
 * vorig jaar, tot het plan voor volgend jaar er is. Geeft de regels van vorig jaar, of null.
 */
export function terugblik(v: Verkiezing): Parameters | null {
  return v.soort === "akkoord" && v.aangenomen && v.basispad.jaar === JAAR ? vorigJaar : null;
}

/** De titel van de pagina van een verkiezing of plan, ook voor de deelafbeelding. */
export function verkiezingTitel(v: Verkiezing): string {
  if (terugblik(v)) return `Wat veranderde er in ${JAAR} voor jou?`;
  return v.soort === "akkoord"
    ? `${v.menu ?? v.naam}: wat betekent het voor jou?`
    : `${v.naam}: wat betekenen de plannen voor jou?`;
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
  /**
   * Een andere nagebootste bevolking dan die van de site (het basispad is van een ouder jaar, D-125): het lab laadt
   * die pas als je een partij uit deze verkiezing kiest. Null: de bevolking van de site.
   */
  bevolking: { url: string; kalibratie: Kalibratie } | null;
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
      bevolking:
        bevolkingsjaar(jaar) === JAAR
          ? null
          : {
              url: pad(`data/populatie-${bevolkingsjaar(jaar)}.json`),
              kalibratie: bevolking(jaar).kalibratie,
            },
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
