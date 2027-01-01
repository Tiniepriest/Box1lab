/*
 * De pagina-kant van de rekenwerker: start de worker één keer en geeft beloftes terug voor elke vraag.
 * Bij snel schuiven telt alleen de laatste vraag; oudere antwoorden worden genegeerd.
 */
import { kopie, type Kalibratie, type Oplossing, type Parameters } from "@box1lab/engine";

import type { BasisSamenvatting, UitkomstSamenvatting } from "./samenvatting.ts";

export type { BasisSamenvatting, UitkomstSamenvatting } from "./samenvatting.ts";

export type Bericht =
  | { soort: "klaar"; basis: BasisSamenvatting }
  | { soort: "basis"; id: number; basis: BasisSamenvatting }
  | { soort: "uitkomst"; id: number; uitkomst: UitkomstSamenvatting }
  | { soort: "neutraal"; id: number; oplossing: Oplossing }
  | { soort: "fout"; id?: number; melding: string };

let werker: Worker | null = null;
let klaar: Promise<BasisSamenvatting> | null = null;
let volgnummer = 0;
const wachtend = new Map<number, { goed: (v: never) => void; fout: (e: Error) => void }>();

/** Start de rekenwerker (één keer per pagina) en wacht tot de basis klaar is. */
export function startRekenen(
  params: Parameters,
  kalibratie: Kalibratie,
  url: string,
): Promise<BasisSamenvatting> {
  if (klaar) return klaar;
  werker = new Worker(new URL("./rekenwerker.ts", import.meta.url), { type: "module" });
  klaar = new Promise((goed, fout) => {
    werker!.onmessage = (e: MessageEvent<Bericht>) => {
      const b = e.data;
      if (b.soort === "klaar") return goed(b.basis);
      if (b.soort === "fout" && b.id === undefined) return fout(new Error(b.melding));
      const w = b.id !== undefined ? wachtend.get(b.id) : undefined;
      if (!w) return;
      wachtend.delete(b.id!);
      if (b.soort === "fout") w.fout(new Error(b.melding));
      else
        w.goed((b.soort === "uitkomst" ? b.uitkomst : b.soort === "basis" ? b.basis : b.oplossing) as never);
    };
  });
  werker.postMessage({ soort: "start", url, params: kopie(params), kalibratie: kopie(kalibratie) });
  return klaar;
}

function vraag<T>(bericht: Record<string, unknown>): Promise<T> {
  const id = ++volgnummer;
  return new Promise<T>((goed, fout) => {
    wachtend.set(id, { goed: goed as (v: never) => void, fout });
    werker!.postMessage({ ...bericht, id });
  });
}

/** De basis "nu" is het huidige jaar; een andere sleutel is het basispad van een verkiezing (fase 53, D-121). */
export const NU = "nu";

/** Een andere nagebootste bevolking dan die van de site, met haar kalibratie (D-125). */
export interface Bevolking {
  url: string;
  kalibratie: Kalibratie;
}

/**
 * Bouwt (één keer per sleutel) een basis om tegen te rekenen, en geeft de samenvatting. Met `bevolking` op die
 * bevolking (de rekenwerker laadt die dan eerst), anders op die van de site.
 */
export async function kiesBasis(
  sleutel: string,
  params: Parameters,
  bevolking: Bevolking | null = null,
): Promise<BasisSamenvatting> {
  await klaar;
  return vraag<BasisSamenvatting>({
    soort: "basis",
    sleutel,
    params: kopie(params),
    ...(bevolking ? { url: bevolking.url, kalibratie: kopie(bevolking.kalibratie) } : {}),
  });
}

let laatsteSimulatie = 0;

/** Rekent een scenario door. Geeft null als er inmiddels een nieuwere vraag is gesteld. */
export async function simuleerScenario(
  params: Parameters,
  sleutel: string = NU,
): Promise<UitkomstSamenvatting | null> {
  await klaar;
  const mijn = ++laatsteSimulatie;
  const u = await vraag<UitkomstSamenvatting>({ soort: "simuleer", sleutel, params: kopie(params) });
  return mijn === laatsteSimulatie ? u : null;
}

export async function maakBudgetneutraal(
  params: Parameters,
  via: "vrijstelling" | "tarieven",
  sleutel: string = NU,
): Promise<Oplossing> {
  await klaar;
  return vraag<Oplossing>({ soort: "neutraal", sleutel, params: kopie(params), via });
}
