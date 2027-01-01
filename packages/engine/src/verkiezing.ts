import { z } from "zod";
import { berekenHuishouden, type Huishouden } from "./huishouden.ts";
import { datumSchema as datum } from "./datum.ts";
import { formatteerFouten, type Parameters } from "./parameters/schema.ts";
import { bestaatParameter, pasToe, type Wijziging } from "./parameters/wijzig.ts";

/*
 * Verkiezingsmodule (HANDOFF §4). Elke partij is een scenario als lijst maatregelen op het basispad, in een eigen
 * bestand: data/verkiezingen/<verkiezing>/<partij>.yaml. De werkwijze staat in docs/METHODIEK-VERKIEZINGEN.md.
 */

/** Cijfers van het CPB voor heel Nederland. */
const cpbCijfers = z.strictObject({
  /** Mediane koopkracht, procent per jaar, voor alle huishoudens. */
  koopkracht: z.number(),
  /** Idem per 20%-groep van laag naar hoog inkomen. */
  perGroep: z.array(z.number()).length(5),
  /** Personen in armoede aan het eind van de kabinetsperiode, procent. */
  armoede: z.number(),
});

export const verkiezingSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  naam: z.string().min(1),
  /**
   * Korte naam voor het tabblad in het menu (standaard `naam`), bijvoorbeeld "Belastingplan 2027" of "Wat veranderde
   * er in 2027". Kort, zodat het menu op een telefoon past.
   */
  menu: z.string().min(1).max(26).optional(),
  /** Datum van de verkiezing. */
  datum,
  /** Parameterjaar van het basispad (HANDOFF §4.3). */
  basispad: z.strictObject({
    jaar: z.number().int(),
    toelichting: z.string().min(1),
    /** Waar het basispad afwijkt van de regels van `jaar`: beleid dat al vastlag voor de kabinetsperiode (D-115). */
    wijzigingen: z
      .array(z.strictObject({ parameter: z.string().min(1), zet: z.unknown(), bron: z.string().min(1) }))
      .default([]),
  }),
  /**
   * Koopkracht volgens het CPB zonder nieuw beleid. Is dit er, dan toont de site per partij de cijfers van het CPB
   * voor heel Nederland in plaats van onze eigen (D-115).
   */
  cpb: z
    .strictObject({
      titel: z.string().min(1),
      url: z.url(),
      groepen: z.array(z.string()).length(5),
      basispad: z.lazy(() => cpbCijfers),
      /** Hoeveel partijen het CPB doorrekende; de site zegt dan of ze er allemaal staan. */
      aantalPartijen: z.number().int().positive().optional(),
      /** Wie niet meedeed, in een zin voor de site. */
      nietMeegedaan: z.string().min(1).optional(),
      /** Waarom niet alle doorgerekende partijen er staan; alleen getoond als er partijen ontbreken. */
      nietGepubliceerd: z.string().min(1).optional(),
    })
    .optional(),
  /** Fictieve testpartijen: de site toont dan een duidelijke waarschuwing. */
  fictief: z.boolean(),
  /**
   * "verkiezing": partijprogramma's. "akkoord": routes in onderhandelingen (bijvoorbeeld over een belastingplan);
   * `datum` is dan de stemming. De site past de woorden aan.
   */
  soort: z.enum(["verkiezing", "akkoord"]).default("verkiezing"),
  /** Uitleg bovenaan de pagina. */
  uitleg: z.string().optional(),
  /** Korte, opvallende noot onder de uitleg, bijvoorbeeld om een misverstand recht te zetten (fase 32). */
  noot: z.strictObject({ titel: z.string().min(1), tekst: z.string().min(1) }).optional(),
  /**
   * Vier-ogen-principe: gepubliceerde partijen moeten door een tweede persoon gecontroleerd zijn. Alleen op besluit
   * van de eigenaar uit te zetten; de site meldt dan duidelijk dat er niet onafhankelijk is gecontroleerd.
   */
  vierOgen: z.boolean().default(true),
  /**
   * Alleen bij een akkoord: de Tweede Kamer heeft het plan aangenomen (op `datum`). Er zijn dan geen routes meer;
   * de site toont wat het aangenomen plan met jou doet en waar het verschil vandaan komt.
   */
  aangenomen: z.boolean().default(false),
});

const wijzigingSoort = z.union([
  z.strictObject({ type: z.literal("plus"), waarde: z.number().finite() }),
  z.strictObject({ type: z.literal("factor"), waarde: z.number().finite() }),
  z.strictObject({ type: z.literal("zet"), waarde: z.unknown() }),
]);

const maatregelSchema = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9-]+$/, "Een id bestaat uit kleine letters, cijfers en streepjes."),
    omschrijving: z.string().min(1),
    categorie: z.enum(["belasting", "toeslagen", "zorg", "wonen", "uitkeringen"]),
    /** Eén parameter veranderen ... */
    parameter: z.string().min(1).optional(),
    wijziging: wijzigingSoort.optional(),
    /** ... of meerdere tegelijk, als één belofte meerdere parameters raakt (bijvoorbeeld alle knikken van een korting). */
    wijzigingen: z
      .array(z.strictObject({ parameter: z.string().min(1), wijziging: wijzigingSoort }))
      .min(1)
      .optional(),
    bron: z.strictObject({
      /** "programma" of een sleutel uit `bronnen`. */
      document: z.string().min(1),
      pagina: z.number().int().positive({ message: "Elke maatregel heeft een paginanummer." }),
      citaat: z.string().optional(),
    }),
    /** Hoe zeker is de vertaling van het programma naar deze parameter? */
    zekerheid: z.enum(["hoog", "middel", "laag"]),
    toelichting: z.string().optional(),
  })
  .refine(
    (m) => (m.wijzigingen ? !m.parameter && !m.wijziging : !!m.parameter && !!m.wijziging),
    "Een maatregel heeft óf 'parameter' en 'wijziging', óf een lijst 'wijzigingen'.",
  );

export const partijSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  naam: z.string().min(1),
  programma: z.strictObject({ titel: z.string().min(1), url: z.url(), geraadpleegd: datum }),
  bronnen: z.record(z.string(), z.url()).default({}),
  status: z.enum(["concept", "gecontroleerd", "gepubliceerd"]),
  /** Naam of initialen van de tweede controleur (vier-ogen-principe). */
  gecontroleerd_door: z.string().default(""),
  maatregelen: z.array(maatregelSchema),
  niet_gemodelleerd: z.array(z.string().min(1)).default([]),
  /** Korte noot bovenaan de partij, bijvoorbeeld waar onze uitkomst afwijkt van die van het CPB (D-117). */
  noot: z.string().min(1).optional(),
  /** Uitkomst van het CPB voor heel Nederland met het hele programma. */
  cpb: cpbCijfers.optional(),
});

export type Verkiezing = z.infer<typeof verkiezingSchema>;
export type Partij = z.infer<typeof partijSchema>;
export type Maatregel = Partij["maatregelen"][number];

export function valideerVerkiezing(data: unknown, bestand = "verkiezing"): Verkiezing {
  const r = verkiezingSchema.safeParse(data);
  if (!r.success) throw new Error(formatteerFouten(r.error, bestand));
  return r.data;
}

type WijzigingSoort = z.infer<typeof wijzigingSoort>;

function enkele(parameter: string, w: WijzigingSoort): Wijziging {
  if (w.type === "plus") return { parameter, plus: w.waarde };
  if (w.type === "factor") return { parameter, maal: w.waarde };
  return { parameter, zet: w.waarde };
}

/** Zet een maatregel om in wijzigingen voor de rekenkern. */
export function alsWijzigingen(m: Maatregel): Wijziging[] {
  if (m.wijzigingen) return m.wijzigingen.map((x) => enkele(x.parameter, x.wijziging));
  return [enkele(m.parameter!, m.wijziging!)];
}

export function partijWijzigingen(p: Partij): Wijziging[] {
  return p.maatregelen.flatMap(alsWijzigingen);
}

/**
 * Valideert een partijbestand: schema, bestaande parameters, bronnen, vier-ogen-principe en een geldige uitkomst.
 * Alle fouten tegelijk, met bestandsnaam, zodat CI meteen laat zien wat er mis is.
 */
export function valideerPartij(
  data: unknown,
  params: Parameters,
  bestand = "partij",
  vierOgen = true,
): Partij {
  const r = partijSchema.safeParse(data);
  if (!r.success) throw new Error(formatteerFouten(r.error, bestand));
  const p = r.data;
  const fouten: string[] = [];
  const ids = new Set<string>();
  for (const m of p.maatregelen) {
    if (ids.has(m.id)) fouten.push(`${bestand}: maatregel '${m.id}' komt twee keer voor`);
    ids.add(m.id);
    for (const w of alsWijzigingen(m)) {
      if (!bestaatParameter(params, w.parameter)) {
        fouten.push(`${bestand}: maatregel '${m.id}' gebruikt onbekende parameter '${w.parameter}'`);
      }
    }
    if (m.bron.document !== "programma" && !(m.bron.document in p.bronnen)) {
      fouten.push(`${bestand}: maatregel '${m.id}' verwijst naar onbekend document '${m.bron.document}'`);
    }
    if (m.zekerheid !== "hoog" && !m.toelichting) {
      fouten.push(`${bestand}: maatregel '${m.id}' heeft zekerheid '${m.zekerheid}' maar geen toelichting`);
    }
  }
  if (vierOgen && p.status === "gepubliceerd" && !p.gecontroleerd_door.trim()) {
    fouten.push(
      `${bestand}: status 'gepubliceerd' mag alleen na controle door een tweede persoon (gecontroleerd_door)`,
    );
  }
  if (!fouten.length) {
    try {
      pasToe(params, partijWijzigingen(p), bestand);
    } catch (e) {
      fouten.push((e as Error).message);
    }
  }
  if (fouten.length) throw new Error(fouten.join("\n"));
  return p;
}

/** De parameters van het basispad: het parameterjaar plus het beleid dat al vastlag. */
export function basispadParameters(v: Verkiezing, params: Parameters): Parameters {
  return pasToe(
    params,
    v.basispad.wijzigingen.map(({ parameter, zet }) => ({ parameter, zet })),
    `basispad ${v.id}`,
  );
}

export interface MaatregelEffect {
  maatregel: Maatregel;
  /**
   * Verandering van het besteedbaar inkomen door deze maatregel, euro per jaar. Verandert een partij de nominale
   * zorgpremie, dan telt dat hier wel mee (anders dan in `besteedbaar`, D-093): het is dan beleid, vaak in ruil voor
   * de zorgtoeslag (D-115).
   */
  effect: number;
}

/**
 * Effect van een partijprogramma op één huishouden, uitgesplitst per maatregel. De maatregelen worden in volgorde
 * stapelend toegepast; de effecten tellen zo precies op tot het totaal.
 */
export function effectVoorHuishouden(
  h: Huishouden,
  basis: Parameters,
  partij: Partij,
): { totaal: number; perMaatregel: MaatregelEffect[] } {
  const over = (r: ReturnType<typeof berekenHuishouden>) => r.besteedbaar - r.zorgpremie;
  const start = over(berekenHuishouden(h, basis));
  let vorige = start;
  const toegepast: Wijziging[] = [];
  const perMaatregel = partij.maatregelen.map((m) => {
    toegepast.push(...alsWijzigingen(m));
    const p = pasToe(basis, toegepast);
    const nu = over(berekenHuishouden(h, p, basis));
    const effect = nu - vorige;
    vorige = nu;
    return { maatregel: m, effect };
  });
  return { totaal: vorige - start, perMaatregel };
}
