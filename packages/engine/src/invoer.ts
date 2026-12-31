import { z } from "zod";
import { formatteerFouten } from "@box1lab/kern";
import { vulBijstandIn, type Huishouden, type Lid } from "./huishouden.ts";
import type { Parameters } from "./parameters/schema.ts";
import type { Kinderopvang } from "./regels/toeslagen/kot.ts";
import { aowPerJaar } from "./regels/uitkeringen.ts";
import { box3 } from "./regels/box3.ts";

/*
 * Het gedeelde invoerformulier (HANDOFF §3.3): wat een bezoeker invult over het eigen huishouden. Gebruikt door de
 * calculator, het scenariolab en de verkiezingsmodule. De omzetting naar een Huishouden staat hier, zodat de site
 * geen eigen rekenregels heeft.
 */

const bedrag = z.number().finite().nonnegative();

export const persoonInvoerSchema = z.strictObject({
  leeftijd: z.number().int().min(15).max(110),
  soort: z.enum(["loondienst", "zzp", "bijstand", "werknemersverzekering", "aow", "geen"]),
  /** Bruto inkomen uit werk of uitkering; bij "zzp" de winst; bij "aow" het aanvullend pensioen; niet bij bijstand. */
  bedrag,
  periode: z.enum(["jaar", "maand"]),
  /** Alleen bij loondienst en WW of WIA per maand: zit het vakantiegeld al in het maandbedrag? */
  inclusiefVakantiegeld: z.boolean(),
  /** Alleen bij loondienst per maand: een 13e maand, één maandbedrag extra per jaar. */
  dertiendeMaand: z.boolean().default(false),
  /** Alleen bij loondienst: bruto extra per jaar, zoals een bonus of eindejaarsuitkering. */
  extraPerJaar: bedrag.default(0),
  /** Alleen bij loondienst: het eigen deel van de pensioenpremie per maand, zoals op de loonstrook (0 = geen). */
  pensioenpremiePerMaand: bedrag.default(0),
  /**
   * Alleen voor de site (D-106): de premie komt uit de rekenhulp, en rekent mee als het loon verandert. `id` is een
   * pensioenregeling uit `data/pensioenregelingen/<jaar>.yaml`, of "gemiddeld" voor het gemiddelde bij je loon.
   * Wie zelf een bedrag invult, haalt dit weg. Het model rekent alleen met `pensioenpremiePerMaand`.
   */
  pensioenregeling: z
    .strictObject({
      id: z.string().min(1),
      /** Deel van een volle werkweek, 0 tot en met 1 (gewone regelingen). */
      deeltijd: z.number().min(0).max(1).optional(),
      /** Uren per week (regelingen per uur). */
      urenPerWeek: z.number().min(0).max(60).optional(),
    })
    .optional(),
  /** Alleen bij zzp: voldoet aan het urencriterium voor de ondernemersaftrek. */
  urencriterium: z.boolean().default(true),
  /** Alleen bij zzp: mag de startersaftrek gebruiken. */
  starter: z.boolean().default(false),
});

export const invoerSchema = z.strictObject({
  personen: z.array(persoonInvoerSchema).min(1).max(2),
  kinderen: z.array(
    z.strictObject({
      leeftijd: z.number().int().min(0).max(30),
      /** Bruto jaarinkomen van een meerderjarig kind. */
      inkomen: bedrag,
      opvang: z.enum(["geen", "dagopvang", "buitenschoolse", "gastouder"]),
      urenPerMaand: bedrag,
      uurprijs: bedrag,
    }),
  ),
  /** Wie inwoont of geen woonlasten heeft, kiest "huur" met huur 0: dat rekent hetzelfde. */
  wonen: z.enum(["huur", "koop"]),
  huurPerMaand: bedrag,
  /** Alleen bij huur: een zelfstandige woning met eigen voordeur, keuken en toilet (geen kamer). */
  zelfstandigeWoning: z.boolean().default(true),
  woz: bedrag,
  hypotheekrente: bedrag,
  /**
   * Alleen bij koop: is de hypotheekrente aftrekbaar (D-101)? Nee bij een hypotheek die langer dan 30 jaar loopt of
   * na 2012 is afgesloten zonder af te lossen: dan alleen het eigenwoningforfait, en de schuld hoort in box 3.
   * Ontbreekt het, dan wel.
   */
  hypotheekrenteAftrekbaar: z.boolean().optional(),
  /** Spaargeld en betaalrekeningen op 1 januari (box 3: banktegoeden). */
  vermogen: bedrag,
  /** Beleggingen en andere bezittingen, zoals een tweede woning (box 3: overige bezittingen). */
  beleggingen: bedrag.default(0),
  /** Schulden, niet de hypotheek van de eigen woning. */
  schulden: bedrag.default(0),
});

export type PersoonInvoer = z.infer<typeof persoonInvoerSchema>;
export type Invoer = z.infer<typeof invoerSchema>;

export function valideerInvoer(data: unknown): Invoer {
  const r = invoerSchema.safeParse(data);
  if (!r.success) throw new Error(formatteerFouten(r.error, "invoer"));
  return r.data;
}

/**
 * Bruto jaarinkomen uit wat iemand invult: per maand of per jaar, met of zonder vakantiegeld, plus wat er bij
 * loondienst eens per jaar bij komt (13e maand, bonus). Vakantiegeld komt er alleen bij loon en bij WW of WIA bij;
 * een zzp'er krijgt het niet, en bij een pensioen tellen we het bedrag dat je per maand krijgt (D-088).
 */
export function jaarbedrag(persoon: PersoonInvoer, p: Parameters): number {
  const loondienst = persoon.soort === "loondienst";
  const extra = loondienst ? persoon.extraPerJaar : 0;
  if (persoon.periode === "jaar") return persoon.bedrag + extra;
  const metVakantiegeld =
    (loondienst || persoon.soort === "werknemersverzekering") && !persoon.inclusiefVakantiegeld;
  const factor = metVakantiegeld ? 1 + p.loon.vakantiegeld / 100 : 1;
  const dertiende = loondienst && persoon.dertiendeMaand ? persoon.bedrag : 0;
  return persoon.bedrag * 12 * factor + dertiende + extra;
}

/**
 * Het loon waarover je pensioen opbouwt, als voorstel voor de rekenhulp (D-102): het bruto jaarloon met vakantiegeld
 * en 13e maand, zonder bonus. Welk loon precies meetelt, staat in het pensioenreglement; de bezoeker kan het aanpassen.
 */
export function pensioengevendLoon(persoon: PersoonInvoer, p: Parameters): number {
  if (persoon.soort !== "loondienst") return 0;
  return jaarbedrag(persoon, p) - persoon.extraPerJaar;
}

/**
 * Vanaf de AOW-leeftijd krijg je AOW, ook als je werkt (D-088). Werk je, dan komt je loon of winst erbij. Bijstand,
 * WW en WIA stoppen bij de AOW-leeftijd: dan rekenen we alleen met de AOW.
 */
function lidMetAow(persoon: PersoonInvoer, partners: boolean, p: Parameters): Lid {
  const aow = aowPerJaar(p, partners);
  const leeftijd = persoon.leeftijd;
  const bedrag = jaarbedrag(persoon, p);
  if (persoon.soort === "loondienst")
    return {
      inkomen: aow + bedrag,
      soort: "werk",
      uitkering: aow,
      aowLeeftijd: true,
      leeftijd,
      pensioenpremie: persoon.pensioenpremiePerMaand * 12,
    };
  if (persoon.soort === "zzp")
    return {
      inkomen: aow + bedrag,
      soort: "werk",
      uitkering: aow,
      aowLeeftijd: true,
      leeftijd,
      ondernemer: { urencriterium: persoon.urencriterium, starter: persoon.starter },
    };
  return { inkomen: aow + (persoon.soort === "aow" ? bedrag : 0), soort: "aow", uitkering: aow, leeftijd };
}

function lid(persoon: PersoonInvoer, partners: boolean, p: Parameters): Lid {
  if (heeftAowLeeftijd(persoon.leeftijd, p)) return lidMetAow(persoon, partners, p);
  return { ...lidZonderLeeftijd(persoon, partners, p), leeftijd: persoon.leeftijd };
}

function lidZonderLeeftijd(persoon: PersoonInvoer, partners: boolean, p: Parameters): Lid {
  const bedrag = jaarbedrag(persoon, p);
  switch (persoon.soort) {
    case "loondienst":
      return {
        inkomen: bedrag,
        soort: "werk",
        uitkering: 0,
        pensioenpremie: persoon.pensioenpremiePerMaand * 12,
      };
    case "zzp":
      return {
        inkomen: bedrag,
        soort: "werk",
        uitkering: 0,
        ondernemer: { urencriterium: persoon.urencriterium, starter: persoon.starter },
      };
    case "bijstand":
      // Het bedrag volgt uit de norm; dat vult huishoudenUitInvoer in als alle leden bekend zijn.
      return { inkomen: 0, soort: "uitkering", uitkering: 0, uitkeringSoort: "bijstand" };
    case "werknemersverzekering":
      return { inkomen: bedrag, soort: "uitkering", uitkering: bedrag, uitkeringSoort: persoon.soort };
    case "aow": {
      const aow = aowPerJaar(p, partners);
      return { inkomen: aow + bedrag, soort: "aow", uitkering: aow };
    }
    case "geen":
      return { inkomen: 0, soort: "geen", uitkering: 0 };
  }
}

/** Zet het ingevulde formulier om in een huishouden voor de rekenkern. */
export function huishoudenUitInvoer(invoer: Invoer, p: Parameters): Huishouden {
  const partners = invoer.personen.length === 2;
  const kinderopvang: Kinderopvang[] = invoer.kinderen
    .filter((k) => k.opvang !== "geen" && k.urenPerMaand > 0)
    .map((k) => ({
      soort: k.opvang as Kinderopvang["soort"],
      urenPerMaand: k.urenPerMaand,
      uurprijs: k.uurprijs,
    }));
  const leden = invoer.personen.map((persoon) => lid(persoon, partners, p));
  // Bijstand alleen onder de AOW-leeftijd en onder de vermogensgrens; anders geen inkomen.
  const teVeelVermogen = bijstandVermogenTeHoog(invoer, p);
  const bijstand = invoer.personen.map(
    (x) => x.soort === "bijstand" && !heeftAowLeeftijd(x.leeftijd, p) && !teVeelVermogen,
  );
  invoer.personen.forEach((x, i) => {
    if (x.soort === "bijstand" && teVeelVermogen && !heeftAowLeeftijd(x.leeftijd, p))
      leden[i] = { inkomen: 0, soort: "geen", uitkering: 0, leeftijd: x.leeftijd };
  });
  vulBijstandIn(leden, bijstand, partners, p);
  const vermogen = { bank: invoer.vermogen, overig: invoer.beleggingen, schulden: invoer.schulden };
  return {
    leden,
    partners,
    kinderen: invoer.kinderen.map((k) => k.leeftijd),
    kindInkomens: invoer.kinderen.map((k) => (k.leeftijd >= p.zorg.volwassenVanaf ? k.inkomen : 0)),
    huurPerMaand: invoer.wonen === "huur" ? invoer.huurPerMaand : 0,
    zelfstandigeWoning: invoer.wonen === "huur" ? invoer.zelfstandigeWoning : true,
    hypotheekrente:
      invoer.wonen === "koop" && invoer.hypotheekrenteAftrekbaar !== false ? invoer.hypotheekrente : 0,
    woz: invoer.wonen === "koop" ? invoer.woz : 0,
    kinderopvang,
    // De vermogensgrens van de toeslagen gaat over de rendementsgrondslag: bezittingen min schulden boven de drempel.
    vermogen: Math.max(0, box3(vermogen, partners, p).rendementsgrondslag),
    box3: vermogen,
  };
}

/**
 * Hypotheekrente per jaar uit de schuld die nog openstaat en het rentepercentage (D-075). Dat is de rente van deze
 * maand maal twaalf; omdat je aflost, betaal je over een heel jaar iets minder.
 */
export function renteUitHypotheek(schuld: number, rentePercentage: number): number {
  return (schuld * rentePercentage) / 100;
}

/** Een persoon heeft de AOW-leeftijd volgens de parameters. */
export function heeftAowLeeftijd(leeftijd: number, p: Parameters): boolean {
  return leeftijd >= p.uitkeringen.aowLeeftijd;
}

/** Vermogen voor de bijstand: spaargeld en beleggingen min schulden (de eigen woning zit er niet in). */
export function bijstandVermogen(invoer: Invoer): number {
  return Math.max(0, invoer.vermogen + invoer.beleggingen - invoer.schulden);
}

/** De vermogensgrens van de bijstand voor dit huishouden: een gezin (partners of een minderjarig kind) of alleen. */
export function bijstandVermogensgrens(invoer: Invoer, p: Parameters): number {
  const gezin = invoer.personen.length > 1 || invoer.kinderen.some((k) => k.leeftijd < 18);
  return p.bijstand.vermogensgrens[gezin ? "gezin" : "alleenstaand"];
}

/** Heeft dit huishouden meer vermogen dan de bijstand toestaat? Dan eerst dat vermogen gebruiken (D-088). */
export function bijstandVermogenTeHoog(invoer: Invoer, p: Parameters): boolean {
  return bijstandVermogen(invoer) > bijstandVermogensgrens(invoer, p);
}
