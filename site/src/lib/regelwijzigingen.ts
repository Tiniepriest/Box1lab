/*
 * De belangrijkste regels van twee jaren naast elkaar, voor "Wat verandert er in de regels?" op de pagina van het
 * Belastingplan (fase 41). Alleen opzoeken in de parameters; waar iets berekend moet worden (de zorgtoeslag),
 * rekent de engine. Geen bedragen in deze code: alles komt uit data/parameters/<jaar>.yaml.
 */
import { zorgtoeslag, type Parameters } from "@box1lab/engine";
import { euro, getal } from "./format.ts";

type Soort = "euro" | "procent";

interface Regel {
  label: string;
  soort: Soort;
  /** Welke kant gunstig is voor je inkomen: een hoger tarief is ongunstig, een hogere schijfgrens of korting gunstig. */
  gunstig: "hoger" | "lager";
  waarde: (p: Parameters) => number;
  /** Sectie in het parameterbestand: is de bron daarvan een raming, dan staat er een sterretje. */
  sectie: string;
}

const MIN = "−";
const maxBedrag = (staffel: { bedrag: number }[]) => Math.max(...staffel.map((s) => s.bedrag));
const schijf = (p: Parameters, i: number) => p.box1.schijven[i]!;

const GROEPEN: { titel: string; regels: Regel[] }[] = [
  {
    titel: "Belasting op werk en woning (box 1)",
    regels: [
      {
        label: "Tarief eerste schijf",
        gunstig: "lager",
        soort: "procent",
        waarde: (p) => schijf(p, 0).tarief,
        sectie: "box1",
      },
      {
        label: "Eerste schijf tot",
        gunstig: "hoger",
        soort: "euro",
        waarde: (p) => schijf(p, 0).tot ?? 0,
        sectie: "box1",
      },
      {
        label: "Tarief tweede schijf",
        gunstig: "lager",
        soort: "procent",
        waarde: (p) => schijf(p, 1).tarief,
        sectie: "box1",
      },
      {
        label: "Toptarief vanaf",
        gunstig: "hoger",
        soort: "euro",
        waarde: (p) => schijf(p, 1).tot ?? 0,
        sectie: "box1",
      },
      {
        label: "Toptarief",
        gunstig: "lager",
        soort: "procent",
        waarde: (p) => p.box1.schijven.at(-1)!.tarief,
        sectie: "box1",
      },
      {
        label: "Algemene heffingskorting, maximaal",
        gunstig: "hoger",
        soort: "euro",
        waarde: (p) => maxBedrag(p.heffingskortingen.algemeen.staffel),
        sectie: "heffingskortingen.algemeen",
      },
      {
        label: "Arbeidskorting, maximaal",
        gunstig: "hoger",
        soort: "euro",
        waarde: (p) => maxBedrag(p.heffingskortingen.arbeid.staffel),
        sectie: "heffingskortingen.arbeid",
      },
      {
        label: "Ouderenkorting, maximaal",
        gunstig: "hoger",
        soort: "euro",
        waarde: (p) => maxBedrag(p.heffingskortingen.ouderen.staffel),
        sectie: "heffingskortingen.ouderen",
      },
      {
        label: "Combinatiekorting, maximaal",
        gunstig: "hoger",
        soort: "euro",
        waarde: (p) => p.heffingskortingen.combinatie.maximum ?? 0,
        sectie: "heffingskortingen.combinatie",
      },
      {
        label: "Hypotheekrenteaftrek, hoogste tarief",
        gunstig: "hoger",
        soort: "procent",
        waarde: (p) => p.eigenWoning.aftrekMaxTarief,
        sectie: "eigenWoning",
      },
    ],
  },
  {
    titel: "Sparen en beleggen (box 3)",
    regels: [
      {
        label: "Heffingsvrij vermogen per persoon",
        gunstig: "hoger",
        soort: "euro",
        waarde: (p) => p.box3.heffingsvrijVermogen,
        sectie: "box3",
      },
      { label: "Tarief", gunstig: "lager", soort: "procent", waarde: (p) => p.box3.tarief, sectie: "box3" },
      {
        label: "Vast rendement op spaargeld",
        gunstig: "lager",
        soort: "procent",
        waarde: (p) => p.box3.rendement.banktegoeden,
        sectie: "box3",
      },
      {
        label: "Vast rendement op beleggingen",
        gunstig: "lager",
        soort: "procent",
        waarde: (p) => p.box3.rendement.overig,
        sectie: "box3",
      },
    ],
  },
  {
    titel: "Zorg, toeslagen en uitkeringen",
    regels: [
      {
        label: "Zorgtoeslag alleenstaande, maximaal per jaar",
        gunstig: "hoger",
        soort: "euro",
        waarde: (p) => zorgtoeslag(0, false, 0, p),
        sectie: "toeslagen.zorgtoeslag",
      },
      {
        label: "Huurtoeslag: hoogste huur",
        gunstig: "hoger",
        soort: "euro",
        waarde: (p) => p.toeslagen.huurtoeslag.huurgrens,
        sectie: "toeslagen.huurtoeslag",
      },
      {
        label: "Kindgebonden budget per kind, maximaal",
        gunstig: "hoger",
        soort: "euro",
        waarde: (p) => p.toeslagen.kindgebondenBudget.perKind,
        sectie: "toeslagen.kindgebondenBudget",
      },
      {
        label: "Kinderbijslag per kwartaal, kind tot 6 jaar",
        gunstig: "hoger",
        soort: "euro",
        waarde: (p) => p.kinderbijslag.perKwartaal[0]!.eersteHalfjaar,
        sectie: "kinderbijslag",
      },
      {
        label: "AOW alleenstaande, bruto per maand",
        gunstig: "hoger",
        soort: "euro",
        waarde: (p) => p.uitkeringen.aow.alleenstaand.perMaandEersteHalfjaar,
        sectie: "uitkeringen",
      },
      {
        label: "Bijstand alleenstaande, netto per maand",
        gunstig: "hoger",
        soort: "euro",
        waarde: (p) => p.bijstand.alleenstaand.eersteHalfjaar,
        sectie: "bijstand",
      },
      {
        label: "Inkomensafhankelijke bijdrage Zvw",
        gunstig: "lager",
        soort: "procent",
        waarde: (p) => p.zorg.zvwBijdrage,
        sectie: "zorg",
      },
    ],
  },
];

export interface RegelRij {
  label: string;
  nu: string;
  straks: string;
  verschil: string;
  /** 1 hoger, −1 lager, 0 gelijk. */
  richting: -1 | 0 | 1;
  /** Voor je inkomen: 1 gunstig, −1 ongunstig, 0 gelijk (D-110). Zelfde kleuren als elders: groen erop vooruit. */
  effect: -1 | 0 | 1;
  geraamd: boolean;
}

export interface RegelWijzigingen {
  jaarNu: number;
  jaarStraks: number;
  groepen: { titel: string; rijen: RegelRij[] }[];
}

/** Bron van een sectie (pad met punten), of "" als die er niet is. */
function bronVan(p: Parameters, sectie: string): string {
  let o: unknown = p;
  for (const k of sectie.split(".")) o = (o as Record<string, unknown> | undefined)?.[k];
  const bron = (o as { bron?: unknown } | undefined)?.bron;
  return typeof bron === "string" ? bron : "";
}

// Bedragen onder de € 100 (kwartaal- en maandbedragen) met centen, de rest in hele euro's.
const decimalen = (v: number) => (Number.isInteger(v) || Math.abs(v) >= 1000 ? 0 : 2);

function opmaak(v: number, soort: Soort): string {
  return soort === "procent"
    ? `${v.toLocaleString("nl-NL", { maximumFractionDigits: 2 })}%`
    : euro(v, decimalen(v));
}

function verschilOpmaak(nu: number, straks: number, soort: Soort): string {
  const d = straks - nu;
  if (Math.abs(d) < 0.005) return "gelijk";
  const teken = d > 0 ? "+" : MIN;
  if (soort === "procent") return `${teken}${getal(Math.abs(d), 2)} procentpunt`;
  const dec = Math.max(decimalen(nu), decimalen(straks));
  return `${teken}€ ${getal(Math.abs(Number(d.toFixed(dec))), dec)}`;
}

export function regelWijzigingen(nu: Parameters, straks: Parameters): RegelWijzigingen {
  return {
    jaarNu: nu.jaar,
    jaarStraks: straks.jaar,
    groepen: GROEPEN.map((g) => ({
      titel: g.titel,
      rijen: g.regels.map((r) => {
        const a = r.waarde(nu);
        const b = r.waarde(straks);
        const d = b - a;
        const richting = Math.abs(d) < 0.005 ? 0 : d > 0 ? 1 : -1;
        return {
          label: r.label,
          nu: opmaak(a, r.soort),
          straks: opmaak(b, r.soort),
          verschil: verschilOpmaak(a, b, r.soort),
          richting,
          effect: r.gunstig === "hoger" ? richting : (-richting as -1 | 0 | 1),
          geraamd: bronVan(straks, r.sectie).includes("Raming:"),
        };
      }),
    })),
  };
}
