/*
 * Rekenwerk op de achtergrond (Web Worker, HANDOFF §5.1): de populatie laden, de basis bouwen, scenario's
 * doorrekenen en budgetneutraal maken. Zo blijft de pagina vloeiend, ook bij de oplosser.
 * Alleen de samenvattingen gaan terug naar de pagina, niet de resultaten per huishouden.
 */
import {
  budgetneutraalViaTarieven,
  budgetneutraalViaVrijstelling,
  maakBasis,
  simuleer,
  type Basis,
  type Kalibratie,
  type Parameters,
  type Populatie,
} from "@box1lab/engine";
import type { Bericht } from "./rekenen.ts";
import { samenvatBasis, samenvatUitkomst } from "./samenvatting.ts";

/**
 * De basis waartegen een scenario rekent, per sleutel: "nu" (het huidige jaar) en eventueel het basispad van een
 * verkiezing (fase 53, D-121). Dat basispad rekent op de bevolking van zijn eigen jaar als die een andere is dan
 * die van de site (D-125); elke bevolking wordt één keer geladen.
 */
const bases = new Map<string, Basis>();
const bevolkingen = new Map<string, Promise<Populatie["huishoudens"]>>();
let bevolking: Populatie["huishoudens"] | null = null;
let ijking: Kalibratie | null = null;

function laadBevolking(url: string): Promise<Populatie["huishoudens"]> {
  let p = bevolkingen.get(url);
  if (!p) {
    p = (async () => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`Populatie laden mislukt (${r.status})`);
      // Het bestand is tijdens de build en in CI al tegen het schema gecontroleerd.
      const json = (await r.json()) as Populatie;
      if (!Array.isArray(json?.huishoudens)) throw new Error("Populatiebestand heeft een onverwacht formaat");
      return json.huishoudens;
    })();
    p.catch(() => bevolkingen.delete(url));
    bevolkingen.set(url, p);
  }
  return p;
}

function stuur(b: Bericht) {
  (self as unknown as Worker).postMessage(b);
}

self.onmessage = async (e: MessageEvent) => {
  const m = e.data as
    | { soort: "start"; url: string; params: Parameters; kalibratie: Kalibratie }
    | {
        soort: "basis";
        id: number;
        sleutel: string;
        params: Parameters;
        url?: string;
        kalibratie?: Kalibratie;
      }
    | { soort: "simuleer"; id: number; sleutel: string; params: Parameters }
    | {
        soort: "neutraal";
        id: number;
        sleutel: string;
        params: Parameters;
        via: "vrijstelling" | "tarieven";
      };
  try {
    if (m.soort === "start") {
      bevolking = await laadBevolking(m.url);
      ijking = m.kalibratie;
      const nu = maakBasis(m.params, bevolking, ijking);
      bases.set("nu", nu);
      stuur({ soort: "klaar", basis: samenvatBasis(nu) });
      return;
    }
    if (!bevolking || !ijking) throw new Error("Het model is nog niet geladen");
    if (m.soort === "basis") {
      let b = bases.get(m.sleutel);
      if (!b) {
        b =
          m.url && m.kalibratie
            ? maakBasis(m.params, await laadBevolking(m.url), m.kalibratie)
            : maakBasis(m.params, bevolking, ijking);
        bases.set(m.sleutel, b);
      }
      stuur({ soort: "basis", id: m.id, basis: samenvatBasis(b) });
      return;
    }
    const basis = bases.get(m.sleutel);
    if (!basis) throw new Error(`Onbekende basis '${m.sleutel}'`);
    if (m.soort === "simuleer") {
      stuur({ soort: "uitkomst", id: m.id, uitkomst: samenvatUitkomst(basis, simuleer(basis, m.params)) });
    } else {
      const o =
        m.via === "vrijstelling"
          ? budgetneutraalViaVrijstelling(basis, m.params)
          : budgetneutraalViaTarieven(basis, m.params);
      stuur({ soort: "neutraal", id: m.id, oplossing: o });
    }
  } catch (fout) {
    stuur({ soort: "fout", id: "id" in m ? m.id : undefined, melding: (fout as Error).message });
  }
};
