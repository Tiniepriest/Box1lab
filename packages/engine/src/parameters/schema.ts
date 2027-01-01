import { z } from "zod";

/*
 * Schema van een parameterbestand (data/parameters/<jaar>.yaml).
 *
 * Alle objecten zijn "strict": een onbekende sleutel (bijvoorbeeld een tikfout als "drempelinkomn") is een fout,
 * in plaats van dat de waarde stilletjes wordt genegeerd.
 *
 * Een nieuwe regeling toevoegen: zie docs/NIEUWE-REGELING.md.
 */

const bron = z.string().min(1, "Elke sectie heeft een bron nodig (of 'TODO: bron nodig').");
const bedrag = z.number().finite();
const nietNegatief = z.number().finite().nonnegative();
/** Percentage, als getal: 35,75% is 35.75. */
const pct = z.number().finite();
/** Scenarioknop: 100 = huidige wet, 0 = afgeschaft. */
const niveau = z.number().finite().nonnegative();
const perHuishouden = <T extends z.ZodType>(t: T) => z.strictObject({ alleenstaand: t, partners: t });
const perOmvang = <T extends z.ZodType>(t: T) => z.strictObject({ eenpersoons: t, meerpersoons: t });

/** Een lijst rijen met oplopende "vanaf", waarvan de eerste bij 0 begint. */
const oplopendVanafNul = <T extends z.ZodObject<{ vanaf: z.ZodNumber }>>(rij: T, naam: string) =>
  z
    .array(rij)
    .min(1)
    .refine((s) => s[0]?.vanaf === 0, `De eerste rij van ${naam} begint bij vanaf: 0.`)
    .refine(
      (s) => s.every((r, i) => i === 0 || r.vanaf > s[i - 1]!.vanaf),
      `De rijen van ${naam} staan op volgorde van 'vanaf', van laag naar hoog.`,
    );

const schijf = z.strictObject({ tot: nietNegatief.nullable(), tarief: pct });

const schijven = z
  .array(schijf)
  .min(1)
  .refine((s) => s[s.length - 1]?.tot === null, "De laatste schijf heeft 'tot: null' (geen bovengrens).")
  .refine(
    (s) => s.slice(0, -1).every((b) => b.tot !== null),
    "Alleen de laatste schijf mag 'tot: null' hebben.",
  )
  .refine(
    (s) => s.slice(0, -1).every((b, i) => i === 0 || b.tot! > s[i - 1]!.tot!),
    "De schijfgrenzen lopen op van laag naar hoog.",
  );

/** Afbouw in een rechte lijn: het volle bedrag tot `van`, niets meer vanaf `tot`. */
const afbouwLijn = z
  .strictObject({ van: nietNegatief, tot: nietNegatief })
  .refine((a) => a.tot >= a.van, "Bij een afbouw ligt 'tot' niet lager dan 'van'.");

const staffel = oplopendVanafNul(
  z.strictObject({ vanaf: nietNegatief, bedrag: bedrag, tarief: pct }),
  "een staffel",
);

const aowBedragen = z.strictObject({
  perMaandEersteHalfjaar: nietNegatief,
  perMaandTweedeHalfjaar: nietNegatief,
  /** Vakantiegeld dat per maand wordt opgebouwd (uitbetaald in mei), per halfjaar. */
  vakantiegeldEersteHalfjaar: nietNegatief,
  vakantiegeldTweedeHalfjaar: nietNegatief,
});

const halfjaren = z.strictObject({ eersteHalfjaar: nietNegatief, tweedeHalfjaar: nietNegatief });

export const parametersSchema = z.strictObject({
  jaar: z.number().int().min(2000).max(2100),
  /** Voorlopig: nog niet alle bedragen zijn officieel; de site zegt dat erbij. */
  status: z.enum(["definitief", "voorlopig"]).default("definitief"),
  /** Uitleg bij een voorlopig parameterjaar, getoond op de site. */
  toelichting: z.string().optional(),

  box1: z.strictObject({
    bron,
    vrijstelling: nietNegatief,
    schijven,
    /**
     * Alleen voor scenario's (null = niet): eigen schijven voor een alleenstaande, de meestverdiener en de
     * minstverdiener van een paar, in plaats van `schijven` (Volt, 2025; D-115).
     */
    schijvenPerRol: z
      .strictObject({ alleenstaand: schijven, meestverdiener: schijven, minstverdiener: schijven })
      .nullable(),
    /**
     * Alleen voor scenario's: partners verdelen hun belastbaar inkomen gelijk, als dat minder belasting geeft.
     * "partnersMetKinderen": alleen met een minderjarig kind (JA21, 2025; D-115). "partnersVerplicht": altijd, ook als
     * het meer belasting geeft (SGP, 2025; D-118).
     */
    splitsing: z.enum(["uit", "partners", "partnersMetKinderen", "partnersVerplicht"]),
    aowVerlagingEersteSchijf: pct,
    /**
     * Premies volksverzekeringen in het tarief van de eerste schijf (AOW, Anw, Wlz; voor AOW'ers zonder de
     * AOW-premie). De rest van dat tarief is inkomstenbelasting. Een heffingskorting bestaat in dezelfde verhouding
     * uit een belastingdeel en premiedelen; alleen het belastingdeel kan ook van de belasting in box 3 af.
     */
    premieVolksverzekeringen: pct,
  }),

  heffingskortingen: z.strictObject({
    /**
     * De kortingen voor AOW'ers (`staffelAow`, de ouderenkortingen) horen bij dit tarief van de eerste schijf en deze
     * AOW-verlaging: ze zijn lager omdat AOW'ers geen AOW-premie betalen. Zet een scenario
     * `box1.aowVerlagingEersteSchijf` anders, dan schalen die kortingen mee (D-118). In elk jaarbestand gelijk aan
     * `box1.schijven[0].tarief` en `box1.aowVerlagingEersteSchijf`.
     */
    aowGrondslag: z.strictObject({ bron, tarief: pct, aowVerlaging: pct }),
    algemeen: z.strictObject({ bron, niveau, staffel, staffelAow: staffel }),
    arbeid: z.strictObject({ bron, niveau, staffel, staffelAow: staffel }),
    ouderen: z.strictObject({ bron, niveau, staffel }),
    alleenstaandeOuderen: z.strictObject({ bron, niveau, bedrag: nietNegatief }),
    combinatie: z.strictObject({
      bron,
      niveau,
      staffel,
      maximum: nietNegatief,
      staffelAow: staffel,
      maximumAow: nietNegatief,
    }),
  }),

  eigenWoning: z.strictObject({
    bron,
    forfait: z.strictObject({
      niveau,
      tabel: oplopendVanafNul(z.strictObject({ vanaf: nietNegatief, percentage: pct }), "de forfaittabel"),
      villataks: z.strictObject({ vanaf: nietNegatief, percentage: pct }),
      /**
       * Alleen voor scenario's (null = niet): het forfait telt niet in box 1, maar wordt apart belast tegen dit
       * tarief. De rente blijft aftrekbaar in box 1 (JA21, 2025; D-115).
       */
      losTarief: pct.nullable(),
    }),
    aftrekMaxTarief: pct,
    hillenAftrek: pct,
  }),

  /** Aftrekposten die niet per huishouden worden berekend: budgettair belang per post, in miljard euro. */
  overigeAftrekposten: z.strictObject({ bron, posten: z.record(z.string(), nietNegatief), niveau }),

  toeslagen: z.strictObject({
    zorgtoeslag: z.strictObject({
      bron,
      niveau,
      standaardpremie: nietNegatief,
      drempelinkomen: nietNegatief,
      normpremieDrempel: perHuishouden(pct),
      normpremieAfbouw: pct,
      maxToetsingsinkomen: perHuishouden(nietNegatief),
      maxVermogen: perHuishouden(nietNegatief),
    }),
    huurtoeslag: z.strictObject({
      bron,
      niveau,
      huurgrens: nietNegatief,
      basishuur: perOmvang(nietNegatief),
      kwaliteitskortingsgrens: nietNegatief,
      aftoppingsgrens: z.strictObject({ eenOfTweePersonen: nietNegatief, drieOfMeerPersonen: nietNegatief }),
      vergoeding: z.strictObject({
        totKwaliteitskortingsgrens: pct,
        totAftoppingsgrens: pct,
        totHuurgrens: pct,
      }),
      inkomensijkpunt: perOmvang(nietNegatief),
      afbouw: perOmvang(pct),
      inkomensvrijstellingKind: nietNegatief,
      maxVermogen: perHuishouden(nietNegatief),
      /**
       * Lagere huurgrens als iedereen in het huishouden jonger is dan `totLeeftijd` en er geen kinderen zijn
       * (Wet op de huurtoeslag, artikel 13). Huur daarboven telt niet mee.
       */
      jongeren: z.strictObject({ totLeeftijd: z.number().int().positive(), huurgrens: nietNegatief }),
    }),
    kindgebondenBudget: z.strictObject({
      bron,
      niveau,
      perKind: nietNegatief,
      verhogingKind12tot16: nietNegatief,
      verhogingKind16en17: nietNegatief,
      alleenstaandeOuderkop: nietNegatief,
      /** Geldt de verhoging voor alleenstaande ouders per kind (D66, 2025) in plaats van één keer per gezin? */
      ouderkopPerKind: z.boolean(),
      drempelinkomen: perHuishouden(nietNegatief),
      afbouw: pct,
      maxVermogen: perHuishouden(nietNegatief),
      /** Vanaf het zoveelste kind (oudste eerst) geldt een ander bedrag; hoger dan het aantal kinderen = nooit. */
      volgendeKinderen: z.strictObject({
        vanafKind: z.number().int().positive(),
        perKind: nietNegatief,
        /** Krijgen deze kinderen ook de verhoging voor 12 tot en met 17 jaar? */
        verhoging: z.boolean(),
      }),
    }),
    kinderopvangtoeslag: z.strictObject({
      bron,
      niveau,
      maxUurprijs: z.strictObject({
        dagopvang: nietNegatief,
        buitenschoolse: nietNegatief,
        gastouder: nietNegatief,
      }),
      maxUrenPerMaand: nietNegatief,
      tabel: oplopendVanafNul(
        z.strictObject({ vanaf: nietNegatief, eersteKind: pct, volgendKind: pct }),
        "de kinderopvangtoeslagtabel",
      ),
    }),
  }),

  uitkeringen: z.strictObject({
    bron,
    aowLeeftijd: z.number().int().positive(),
    aow: perHuishouden(aowBedragen),
    /** Scenarioknop: hoogte van de bruto uitkering, 100 = huidige wet. Werkt na de netto-koppeling. */
    niveau: z.strictObject({ aow: niveau, bijstand: niveau, werknemersverzekering: niveau }),
    nettoKoppeling: z.strictObject({
      aow: z.boolean(),
      bijstand: z.boolean(),
      werknemersverzekering: z.boolean(),
    }),
  }),

  /** Box 3: sparen en beleggen, forfaitair stelsel. Bedragen per persoon (partners het dubbele). */
  box3: z.strictObject({
    bron,
    heffingsvrijVermogen: nietNegatief,
    schuldendrempel: nietNegatief,
    /** Forfaitair rendement in procent per soort vermogen. */
    rendement: z.strictObject({ banktegoeden: pct, overig: pct, schulden: pct }),
    tarief: pct,
  }),

  /** Basisinkomen (alleen voor scenario's): een onbelast bedrag voor elke volwassene. */
  basisinkomen: z.strictObject({
    bron,
    perVolwassenePerMaand: nietNegatief,
  }),

  /**
   * Verzilverbare heffingskorting (alleen voor scenario's): een vast bedrag dat je ook krijgt als je te weinig
   * belasting betaalt. De bedragen tellen bij elkaar op en hangen niet van het inkomen af.
   */
  verzilverbareKorting: z.strictObject({
    bron,
    perVolwassene: nietNegatief,
    perHuishouden: nietNegatief,
    alleenstaandeOuder: nietNegatief,
    /** Per kind tot de volwassenleeftijd, naar leeftijd. */
    perKind: z.array(z.strictObject({ totLeeftijd: z.number().int().positive(), bedrag: nietNegatief })),
  }),

  /**
   * Kinderbijdrage (alleen voor scenario's, SGP 2025): per kind een vast deel en een variabel deel dat afloopt boven
   * het drempelinkomen van het huishouden. Vanaf de vermogensgrens alleen het vaste deel. Kinderen ouder dan de
   * laatste groep tellen niet mee.
   */
  kinderbijdrage: z.strictObject({
    bron,
    perKind: z.array(
      z.strictObject({
        totLeeftijd: z.number().int().positive(),
        vast: nietNegatief,
        variabel: nietNegatief,
        /** Afbouw van het variabele deel, per kind, in procent van het inkomen boven de drempel. */
        afbouw: pct,
      }),
    ),
    drempelinkomen: nietNegatief,
    vermogensgrens: nietNegatief,
    /** Het totaal voor een alleenstaande ouder is zoveel keer het bedrag; 1 = hetzelfde. */
    factorAlleenstaandeOuder: nietNegatief,
    /** Een vast bedrag voor elk kind van precies deze leeftijd, buiten de factor en de vermogenstoets. */
    extra: z.array(z.strictObject({ leeftijd: z.number().int().nonnegative(), bedrag: nietNegatief })),
  }),

  /**
   * Draagkrachtkorting (alleen voor scenario's, SGP 2025): een korting per huishouden die afloopt tussen twee
   * inkomens en daarna gelijk blijft. Gaat van de box 1-belasting van het huishouden af, wordt niet uitbetaald.
   * AOW'ers hebben eigen bedragen en een eigen afbouw; met één AOW'er in een paar het gemiddelde.
   */
  draagkrachtkorting: z.strictObject({
    bron,
    bedrag: perHuishouden(nietNegatief),
    bedragAow: perHuishouden(nietNegatief),
    afbouw: pct,
    afbouwAow: pct,
    afbouwVanaf: nietNegatief,
    afbouwTot: nietNegatief,
    /** Krijg je de korting ook als iemand in het huishouden bijstand heeft? */
    metBijstand: z.boolean(),
  }),

  /**
   * Huishoudtoelage (alleen voor scenario's, JA21 2025): een bedrag per persoon, naar leeftijd en of je een partner
   * hebt, dat afloopt met het netto-inkomen van het huishouden (plus box 3-inkomen en een deel van de WOZ-waarde).
   */
  huishoudtoelage: z.strictObject({
    bron,
    volwassene: perHuishouden(nietNegatief),
    aow: perHuishouden(nietNegatief),
    /** Per kind, naar leeftijd; ouder dan de laatste groep telt niet als kind. */
    kinderen: z.array(z.strictObject({ totLeeftijd: z.number().int().positive(), bedrag: nietNegatief })),
    afbouw: z.strictObject({
      volwassene: perHuishouden(afbouwLijn),
      aow: perHuishouden(afbouwLijn),
      kinderen: perHuishouden(afbouwLijn),
    }),
    /** Bij een koophuis telt dit percentage van de WOZ-waarde mee in het inkomen voor de afbouw. */
    wozPercentage: pct,
  }),

  /** Aftrek in box 1 voor werknemers met een loon vanaf `vanafLoon` (alleen voor scenario's). */
  werknemersaftrek: z.strictObject({ bron, bedrag: nietNegatief, vanafLoon: nietNegatief, maxTarief: pct }),

  bijstand: z.strictObject({
    bron,
    /** Netto norm per maand inclusief vakantiegeld, voor 21 jaar tot de AOW-leeftijd. */
    alleenstaand: halfjaren,
    gehuwden: halfjaren,
    minimumLeeftijd: z.number().int().positive(),
    /**
     * Vermogensgrens: met meer vermogen (bezittingen min schulden) krijg je geen bijstand. Gezin = gehuwden,
     * samenwonenden en alleenstaande ouders.
     */
    vermogensgrens: z.strictObject({ alleenstaand: nietNegatief, gezin: nietNegatief }),
  }),

  ondernemers: z.strictObject({
    bron,
    zelfstandigenaftrek: nietNegatief,
    startersaftrek: nietNegatief,
    mkbWinstvrijstelling: pct,
    /** Uren per jaar in de onderneming die nodig zijn voor de ondernemersaftrek. */
    urencriterium: nietNegatief,
    /**
     * Hoogste tarief waartegen de ondernemersaftrek en de mkb-winstvrijstelling werken (tariefsaanpassing, Wet IB
     * 2001, artikel 2.10 lid 2 en 3). Voor de eigen woning staat dit in `eigenWoning.aftrekMaxTarief`.
     */
    aftrekMaxTarief: pct,
  }),

  pensioenpremie: z.strictObject({
    bron,
    /** Standaard werknemersdeel van de pensioenpremie, in procent van het loon tussen franchise en aftoppingsgrens. */
    werknemer: pct,
    franchise: nietNegatief,
    aftoppingsgrens: nietNegatief,
  }),

  /** Aftrek van lijfrentepremie (pensioenrekening), artikel 3.127 Wet IB 2001. */
  lijfrente: z.strictObject({
    bron,
    /** Jaarruimte zonder pensioenopbouw via het werk, in procent van de premiegrondslag. */
    percentage: pct,
    /** Arbeidsinkomen boven deze grens telt niet mee voor de premiegrondslag. */
    aftoppingsgrens: nietNegatief,
    /** In te bouwen AOW-franchise: gaat van het arbeidsinkomen af. */
    franchise: nietNegatief,
  }),

  zorg: z.strictObject({
    bron,
    nominalePremiePerVolwassene: nietNegatief,
    zvwBijdrage: pct,
    zvwMaximumInkomen: nietNegatief,
    volwassenVanaf: z.number().int().positive(),
  }),

  kinderbijslag: z.strictObject({
    bron,
    niveau,
    /** Voor hoeveel kinderen je hoogstens kinderbijslag krijgt (oudste eerst); 99 = geen grens. */
    maxKinderen: z.number().int().nonnegative(),
    perKwartaal: z
      .array(
        z.strictObject({
          totLeeftijd: z.number().int().positive(),
          eersteHalfjaar: nietNegatief,
          tweedeHalfjaar: nietNegatief,
        }),
      )
      .min(1)
      .refine(
        (s) => s.every((r, i) => i === 0 || r.totLeeftijd > s[i - 1]!.totLeeftijd),
        "De leeftijdsgroepen van de kinderbijslag lopen op.",
      ),
  }),

  loon: z.strictObject({
    bron,
    vakantiegeld: pct,
    /** Bruto modaal inkomen per jaar (CPB). Alleen voor het voorbeeldhuishouden op de site, niet in de berekening. */
    modaal: nietNegatief,
  }),

  gedrag: z.strictObject({ bron, eti: z.number().min(0).max(2) }),

  /** Armoedegrens van CBS, Nibud en SCP (D-098): per huishoudtype, met werkelijke woonlasten. */
  armoede: z.strictObject({
    bron,
    /** Jaar van de bedragen in `typen`. */
    peiljaar: z.number().int(),
    /** Prijsstijging (%) per jaar na het peiljaar, tot en met het jaar van dit bestand. */
    indexatie: z.array(pct),
    /** Kinderen jonger dan deze leeftijd tellen als kind, ouder (tot de volwassenleeftijd) als tiener. */
    tienerVanaf: z.number().int().positive(),
    /** Opbrengst van het verplicht eigen risico, miljard euro per jaar. */
    eigenRisicoMld: nietNegatief,
    typen: z
      .array(
        z
          .strictObject({
            volwassenen: z.number().int().positive(),
            tieners: z.number().int().nonnegative(),
            kinderen: z.number().int().nonnegative(),
            /** Armoedegrens per maand, met de normbedragen voor huur en energie erin. */
            grens: nietNegatief,
            huur: nietNegatief,
            energie: nietNegatief,
          })
          .refine((t) => t.huur + t.energie < t.grens, "Huur en energie samen zijn lager dan de grens."),
      )
      .min(1)
      .refine(
        (ts) => new Set(ts.map((t) => `${t.volwassenen}-${t.tieners}-${t.kinderen}`)).size === ts.length,
        "Elk huishoudtype staat er één keer in.",
      ),
  }),

  methodiek: z.strictObject({
    bron,
    equivalentie: z.strictObject({
      extraVolwassene: nietNegatief,
      kind: nietNegatief,
      kindVanafLeeftijd: z.number().int().nonnegative(),
    }),
    winnaarsGrenzen: z.tuple([pct, pct, pct, pct]),
    /** Leeftijdsgrenzen voor de groepen in het lab, oplopend en onder de AOW-leeftijd. */
    leeftijdsgroepen: z
      .tuple([z.number().int().positive(), z.number().int().positive()])
      .refine(([a, b]) => a < b, "De leeftijdsgroepen lopen op: de eerste grens is lager dan de tweede."),
  }),
});

export type Parameters = z.infer<typeof parametersSchema>;
export type Staffel = z.infer<typeof staffel>;
export type Schijf = z.infer<typeof schijf>;

const aantal = z.number().int().nonnegative();
const toeslagDoel = z.strictObject({ ontvangers: aantal, bedragMld: z.number().positive() });

/** Kalibratiedoelen (data/kalibratie/<jaar>.yaml). */
/** Een vermogensbestanddeel bij CBS: [huishoudens die het hebben (x 1.000), totaal (mld), gemiddeld, mediaan (x 1.000)]. */
const bestanddeel = z.tuple([
  z.number().nonnegative(),
  z.number().nonnegative(),
  z.number().nonnegative(),
  z.number().nonnegative(),
]);
const vermogenRij = z.strictObject({
  huishoudens: z.number().positive(),
  bank: bestanddeel,
  effecten: bestanddeel,
  onroerendGoed: bestanddeel,
  overig: bestanddeel,
  studieschuld: bestanddeel,
  schulden: bestanddeel,
});

export const kalibratieSchema = z.strictObject({
  jaar: z.number().int(),
  huishoudens: z.strictObject({
    bron,
    leeftijdsgroepen: z
      .array(
        z.strictObject({
          van: z.number().int(),
          tot: z.number().int(),
          alleenstaand: aantal,
          paar0: aantal,
          paar1: aantal,
          paar2: aantal,
          paar3: aantal,
          eenouder1: aantal,
          eenouder2: aantal,
          eenouder3: aantal,
        }),
      )
      .min(1),
  }),
  woningen: z.strictObject({ bron, koop: aantal, corporatie: aantal, particulier: aantal }),
  inkomen: z.strictObject({
    bron,
    jaar: z.number().int(),
    besteedbaarPercentielen: z.array(z.number().positive()).length(9),
  }),
  inkomensbestanddelen: z.strictObject({
    bron,
    jaar: z.number().int(),
    inkomenEigenWoningMln: z.number().nonnegative(),
    betaaldeHypotheekrenteMln: z.number().nonnegative(),
    belastingOpInkomenMln: z.number().nonnegative(),
    premiesVolksverzekeringenMln: z.number().nonnegative(),
    pensioenpremieWerknemerMln: z.number().nonnegative(),
    inkomenZelfstandigOndernemerMln: z.number().nonnegative(),
    huishoudensMetZelfstandigOndernemer: aantal,
  }),
  /** Pensioenpremie van werknemers per 10%-groep gestandaardiseerd inkomen (laag naar hoog), van CBS. */
  pensioenpremie: z.strictObject({
    bron,
    jaar: z.number().int(),
    perDeciel: z
      .array(
        z.strictObject({
          huishoudensMetLoon: aantal,
          loonMln: z.number().positive(),
          huishoudensMetPremie: aantal,
          premieMln: z.number().nonnegative(),
        }),
      )
      .length(10),
    /** Huishoudens met loon en met premie naar leeftijd hoofdkostwinner: jonger dan 25, 25 tot 65, 65 of ouder. */
    perLeeftijd: z
      .array(
        z.strictObject({
          totLeeftijd: z.number().int().positive().nullable(),
          huishoudensMetLoon: aantal,
          huishoudensMetPremie: aantal,
        }),
      )
      .min(1),
  }),
  /**
   * Groei van de inkomens van een CBS-jaar naar het modeljaar. CBS-tabellen hebben niet allemaal hetzelfde nieuwste
   * jaar; daarom één factor per jaar waaruit een bron komt (D-122).
   */
  indexatie: z.strictObject({
    bron,
    factoren: z.array(z.strictObject({ vanafJaar: z.number().int(), factor: z.number().positive() })).min(1),
  }),
  /** Vermogen van huishoudens in box 3 per 10%-groep gestandaardiseerd inkomen en leeftijd hoofdkostwinner (D-073). */
  vermogen: z.strictObject({
    bron,
    jaar: z.number().int(),
    totaal: vermogenRij,
    perDeciel: z.array(vermogenRij).length(10),
    perLeeftijd: z.array(vermogenRij.extend({ totLeeftijd: z.number().int().positive().nullable() })).min(1),
  }),
  /**
   * Personen met een hoog persoonlijk bruto inkomen (CBS), voor de top van de verdeling (D-068). CBS telt bij het
   * inkomen van werknemers de werkgeverslasten mee; die telt de kalibratie bij het model op om te kunnen vergelijken.
   */
  topinkomens: z.strictObject({
    bron,
    jaar: z.number().int(),
    klassen: z
      .array(
        z.strictObject({
          vanaf: z.number().positive(),
          tot: z.number().positive().nullable(),
          personen: aantal,
          /** Gemiddeld persoonlijk bruto inkomen in de klasse. */
          gemiddeld: z.number().positive(),
        }),
      )
      .min(1),
    werkgeverslasten: z.strictObject({
      bron,
      /** Premies werknemersverzekeringen en Zvw ten laste van de werkgever, in procent van het loon. */
      socialePremies: z.number().min(0).max(100),
      maximumPremieInkomen: z.number().positive(),
      /** Pensioenpremie van de werkgever per euro pensioenpremie van de werknemer. */
      pensioenWerkgeverPerWerknemer: z.number().nonnegative(),
    }),
  }),
  toeslagen: z.strictObject({
    bron,
    zorgtoeslag: toeslagDoel,
    huurtoeslag: toeslagDoel,
    kindgebondenBudget: toeslagDoel,
    kinderopvangtoeslag: toeslagDoel,
  }),
  controle: z.strictObject({ bron, loonEnInkomensheffingMld: z.number().positive(), box3Mld: z.number() }),
  /** Personen en kinderen onder de armoedegrens (%), ter vergelijking in het kalibratierapport (D-098). */
  armoede: z.strictObject({ bron, personen: z.number().nonnegative(), kinderen: z.number().nonnegative() }),
});

export type Kalibratie = z.infer<typeof kalibratieSchema>;

/** Zet zod-fouten om in een leesbare Nederlandse melding met het pad naar de waarde. */
export function formatteerFouten(error: z.ZodError, bestand = "parameters"): string {
  return error.issues
    .map((i) => `${bestand}: ${i.path.length ? i.path.join(".") : "(bestand)"} — ${i.message}`)
    .join("\n");
}

export function valideerParameters(data: unknown, bestand?: string): Parameters {
  const r = parametersSchema.safeParse(data);
  if (!r.success) throw new Error(formatteerFouten(r.error, bestand));
  const a = r.data.armoede;
  if (a.indexatie.length !== r.data.jaar - a.peiljaar)
    throw new Error(
      `${bestand ?? "parameters"}: armoede.indexatie — één percentage per jaar van ${a.peiljaar + 1} tot en met ${r.data.jaar}.`,
    );
  return r.data;
}

export function valideerKalibratie(data: unknown, bestand?: string): Kalibratie {
  const r = kalibratieSchema.safeParse(data);
  if (!r.success) throw new Error(formatteerFouten(r.error, bestand ?? "kalibratie"));
  return r.data;
}
