<script lang="ts">
  import {
    berekenHuishouden,
    effectVoorHuishouden,
    huishoudenUitInvoer,
    inkomenscurve,
    invoerSchema,
    maakHuishouden,
    pasToe,
    partijWijzigingen,
    type Huishouden,
    type Invoer,
    type Parameters,
    type Partij,
    type Verkiezing,
    type Voorbeelden,
  } from "@box1lab/engine";
  import { euro, euroVerschil, getal, miljard, procent, procentVerschil } from "../../lib/format.ts";
  import { pad } from "../../lib/pad.ts";
  import type { Macro } from "../../lib/verkiezingen.ts";
  import type { BelastingPerDeciel } from "@box1lab/engine";
  import Groepen from "../blokken/Groepen.svelte";
  import Posten from "../blokken/Posten.svelte";
  import Figuur from "../grafieken/Figuur.svelte";
  import Lijnen from "../grafieken/Lijnen.svelte";
  import StavenDivergent from "../grafieken/StavenDivergent.svelte";
  import WieBetaalt from "../lab/WieBetaalt.svelte";

  /*
   * Twee partijen (of routes) naast elkaar, met de blokken van het Scenariolab (fase 52). Allebei tegen het
   * basispad; het basispad zelf is ook te kiezen. Bevolkingscijfers zijn tijdens de build berekend, de huishoudens
   * en de lijnen rekenen hier.
   */
  let {
    params,
    verkiezing,
    partijen,
    macro,
    basispad,
    voorbeelden,
    invoer,
    eigen,
    woorden,
  }: {
    params: Parameters;
    verkiezing: Verkiezing;
    partijen: Partij[];
    macro: Record<string, Macro>;
    basispad: { macro: Macro; belasting: BelastingPerDeciel; aantal: number };
    voorbeelden: Voorbeelden;
    invoer: Invoer;
    /** De bezoeker heeft een eigen situatie ingevuld; anders is `invoer` een voorbeeld. */
    eigen: boolean;
    woorden: { een: string; meer: string; Een: string };
  } = $props();

  const BASISPAD = "basispad";
  const BASISNAAM = "Basispad";

  interface Keuze {
    id: string;
    naam: string;
    partij: Partij | null;
    m: Macro;
    p: Parameters;
    cpb: { koopkracht: number; perGroep: number[]; armoede: number } | null;
  }
  const keuzes = $derived<Keuze[]>([
    {
      id: BASISPAD,
      naam: BASISNAAM,
      partij: null,
      m: basispad.macro,
      p: params,
      cpb: verkiezing.cpb?.basispad ?? null,
    },
    ...partijen.map((x) => ({
      id: x.id,
      naam: x.naam,
      partij: x,
      m: macro[x.id]!,
      p: pasToe(params, partijWijzigingen(x)),
      cpb: x.cpb ?? null,
    })),
  ]);

  // Standaard de eerste twee in de lijst die iets doorgerekend hebben; een partij zonder maatregelen is gelijk aan het
  // basispad.
  const metMaatregelen = partijen.filter((x) => x.maatregelen.length > 0);
  let idA = $state(metMaatregelen[0]?.id ?? BASISPAD);
  let idB = $state(metMaatregelen[1]?.id ?? BASISPAD);
  const A = $derived(keuzes.find((k) => k.id === idA)!);
  const B = $derived(keuzes.find((k) => k.id === idB)!);
  const twee = $derived([A, B]);
  const zelfde = $derived(idA === idB);

  // ---------- Huishoudens ----------
  const geldig = $derived(invoerSchema.safeParse($state.snapshot(invoer)));
  /** Effect per huishouden, met een andere zorgpremie erbij, zoals elders op deze pagina (D-115). */
  const effect = (h: Huishouden, k: Keuze) =>
    k.partij ? effectVoorHuishouden(h, params, k.partij).totaal : 0;
  const huishoudens = $derived.by(() => {
    const alle: { label: string; sub: string; h: Huishouden; jij?: boolean }[] = voorbeelden.huishoudens.map(
      (v) => ({ label: v.label, sub: v.omschrijving, h: maakHuishouden(v.invoer, params) }),
    );
    if (eigen && geldig.success)
      alle.push({
        label: "Jij",
        sub: "Jouw situatie",
        h: huishoudenUitInvoer(geldig.data, params),
        jij: true,
      });
    return alle.map((x) => ({
      ...x,
      bruto: berekenHuishouden(x.h, params).bruto,
      a: effect(x.h, A),
      b: effect(x.h, B),
    }));
  });
  const grootsteHuishouden = $derived(
    Math.max(0, ...huishoudens.flatMap((x) => [Math.abs(x.a), Math.abs(x.b)])),
  );

  // ---------- Lijnen ----------
  let curveId = $state(voorbeelden.curves[0]!.id);
  const curve = $derived.by(() => {
    const c = voorbeelden.curves.find((x) => x.id === curveId)!;
    const maak = (b: number): Huishouden =>
      maakHuishouden(
        { ...c.invoer, inkomen1: b, inkomen2: c.partnerAandeel ? b * c.partnerAandeel : c.invoer.inkomen2 },
        params,
      );
    const x: number[] = [];
    for (let v = 5000; v <= 150000; v += 1000) x.push(v);
    // Een andere zorgpremie telt mee (D-119): die is voor dit huishouden bij elk inkomen even groot.
    const premie = (p: Parameters) =>
      berekenHuishouden(maak(x[0]!), p, params).zorgpremie -
      berekenHuishouden(maak(x[0]!), params).zorgpremie;
    const lijn = (k: Keuze) => {
      const r = inkomenscurve(maak, k.p, params, x, 1000);
      const d = premie(k.p);
      return { besteedbaar: r.besteedbaar.map((v) => v - d), marginaleDruk: r.marginaleDruk };
    };
    const basis = lijn(keuzes[0]!);
    const anders = twee.filter((k, i) => k.id !== BASISPAD && (i === 0 || !zelfde));
    return {
      x,
      basis,
      anders: anders.map((k, i) => ({ k, soort: i === 0 ? "scenario" : "tweede", ...lijn(k) })),
    };
  });
  const reeksen = (veld: "besteedbaar" | "marginaleDruk") => [
    { naam: BASISNAAM, waarden: curve.basis[veld], soort: "huidig" as const },
    ...curve.anders.map((l) => ({
      naam: l.k.naam,
      waarden: l[veld],
      soort: l.soort as "scenario" | "tweede",
    })),
  ];

  // ---------- Wie betaalt ----------
  let belastingVan = $state<"a" | "b">("a");
  const belastingKeuze = $derived(belastingVan === "a" ? A : B);
  const programmaVan = (k: Keuze) =>
    k.id === BASISPAD ? "het basispad" : woorden.een === "partij" ? `het programma van ${k.naam}` : k.naam;
</script>

<section class="kaart" aria-labelledby="titel-naast">
  <h2 id="titel-naast">Twee {woorden.meer} naast elkaar</h2>
  <p class="notitie">
    Kies twee {woorden.meer}, of het basispad. Alles hieronder is tegen het basispad: wat verandert er als het
    hele programma in één keer zou gelden?
  </p>
  <div class="vergelijk-keuze">
    <label
      >{woorden.Een} 1
      <select bind:value={idA}
        >{#each keuzes as k (k.id)}<option value={k.id}>{k.naam}</option>{/each}</select
      ></label
    >
    <label
      >{woorden.Een} 2
      <select bind:value={idB}
        >{#each keuzes as k (k.id)}<option value={k.id}>{k.naam}</option>{/each}</select
      ></label
    >
  </div>

  <div class="tabel-wrap">
    <table class="data">
      <thead><tr><th></th><th>{A.naam}</th><th>{B.naam}</th></tr></thead>
      <tbody>
        {#if geldig.success}
          {@const h = huishoudenUitInvoer(geldig.data, params)}
          <tr
            ><td>{eigen ? "Voor jouw huishouden, per jaar" : "Voor het voorbeeldhuishouden, per jaar"}</td><td
              class="num">{euroVerschil(effect(h, A))}</td
            ><td class="num">{euroVerschil(effect(h, B))}</td></tr
          >
        {/if}
        {#if verkiezing.cpb && A.cpb && B.cpb}
          <tr class="tussenkop"><th colspan="3">Volgens het CPB, met het hele programma</th></tr>
          <tr
            ><td>Koopkracht per jaar, alle huishoudens</td><td class="num"
              >{procentVerschil(A.cpb.koopkracht)}</td
            ><td class="num">{procentVerschil(B.cpb.koopkracht)}</td></tr
          >
          {#each verkiezing.cpb.groepen as g, i (g)}
            <tr
              ><td>{g}</td><td class="num">{procentVerschil(A.cpb.perGroep[i]!)}</td><td class="num"
                >{procentVerschil(B.cpb.perGroep[i]!)}</td
              ></tr
            >
          {/each}
          <tr
            ><td>Mensen in armoede in 2030</td><td class="num">{procent(A.cpb.armoede)}</td><td class="num"
              >{procent(B.cpb.armoede)}</td
            ></tr
          >
          <tr class="tussenkop"><th colspan="3">Volgens Box1lab, alleen de doorgerekende maatregelen</th></tr>
        {/if}
        <tr
          ><td>Overheid per saldo</td><td class="num">{miljard(A.m.saldoMld)}</td><td class="num"
            >{miljard(B.m.saldoMld)}</td
          ></tr
        >
        <tr
          ><td>Erop achteruit / vooruit</td><td class="num"
            >{getal(A.m.uitkomst.winnaars[0]! + A.m.uitkomst.winnaars[1]!)}% / {getal(
              A.m.uitkomst.winnaars[3]! + A.m.uitkomst.winnaars[4]!,
            )}%</td
          ><td class="num"
            >{getal(B.m.uitkomst.winnaars[0]! + B.m.uitkomst.winnaars[1]!)}% / {getal(
              B.m.uitkomst.winnaars[3]! + B.m.uitkomst.winnaars[4]!,
            )}%</td
          ></tr
        >
        <tr
          ><td>Onder de armoedegrens</td><td class="num">{procent(A.m.armoede)}</td><td class="num"
            >{procent(B.m.armoede)}</td
          ></tr
        >
        <tr
          ><td>Ongelijkheid (Gini)</td><td class="num">{getal(A.m.gini, 3)}</td><td class="num"
            >{getal(B.m.gini, 3)}</td
          ></tr
        >
        <tr
          ><td>Gini: plek in de wereld</td><td class="num">{A.m.giniPlek} van {A.m.landen}</td><td class="num"
            >{B.m.giniPlek} van {B.m.landen}</td
          ></tr
        >
      </tbody>
    </table>
  </div>
  <p class="notitie">
    Erop achteruit of vooruit: meer dan {getal(params.methodiek.winnaarsGrenzen[2]!)}% verschil in besteedbaar
    inkomen, van alle personen. Gini: 0 is iedereen evenveel, 1 is één persoon alles; plek 1 is het gelijkste
    land.
  </p>
</section>

<section class="kaart" aria-label="Per groep">
  <Groepen {params} kolommen={twee.map((k) => ({ naam: k.naam, uitkomst: k.m.uitkomst }))} />
  {#if verkiezing.cpb}
    <p class="notitie">
      Het CPB rekent met meer maatregelen en over vier jaar, en kijkt naar koopkracht. Daarom wijken deze
      cijfers af van de koopkracht van het CPB hierboven.
    </p>
  {/if}
</section>

<section class="kaart" aria-label="Voorbeeldhuishoudens">
  <h3 class="vraag">Wat betekent het voor deze huishoudens?</h3>
  <p class="notitie">
    Verandering van het besteedbaar inkomen per jaar, tegen het basispad. Een andere zorgpremie telt mee.
    {eigen && geldig.success ? "Jouw situatie heet Jij." : "Vul je eigen situatie in om die hier te zien."}
  </p>
  <div class="figuren-naast">
    {#each [{ k: A, veld: "a" as const }, { k: B, veld: "b" as const }] as { k, veld } (veld)}
      <Figuur titel={k.naam}>
        {#snippet legenda()}
          <span><i class="legenda-blok" style="background: var(--gain)"></i>erop vooruit</span>
          <span><i class="legenda-blok" style="background: var(--loss)"></i>erop achteruit</span>
        {/snippet}
        {#snippet grafiek()}
          <StavenDivergent
            rijen={huishoudens.map((x) => ({
              label: `${x.label} · ${euro(x.bruto)}`,
              nadruk: x.jij,
              sub: x.sub,
              waarde: x[veld],
              tekst: euroVerschil(x[veld]),
              tip: [
                `${x.label}: ${x.sub}`,
                k.naam,
                `${euroVerschil(x[veld])} per jaar (${euroVerschil(x[veld] / 12)} per maand)`,
              ],
            }))}
            asLabel={(v) => euroVerschil(v)}
            drempel={50}
            labelBreedte={220}
            subAltijd
            maxWaarde={grootsteHuishouden}
            beschrijving={`Verandering van het besteedbaar inkomen per voorbeeldhuishouden, ${k.naam}`}
          />
        {/snippet}
      </Figuur>
    {/each}
  </div>
  <details class="naast-tabel">
    <summary>Toon als tabel, met het verschil</summary>
    <div class="tabel-wrap">
      <table class="data">
        <thead
          ><tr><th>Huishouden</th><th>Bruto</th><th>{A.naam}</th><th>{B.naam}</th><th>Verschil</th></tr
          ></thead
        >
        <tbody>
          {#each huishoudens as x (x.label)}
            <tr>
              <td>{x.label} <span class="notitie">{x.sub}</span></td>
              <td class="num">{euro(x.bruto)}</td>
              <td class="num">{euroVerschil(x.a)}</td>
              <td class="num">{euroVerschil(x.b)}</td>
              <td class="num">{euroVerschil(x.b - x.a)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <p class="notitie">Per jaar. Verschil: {B.naam} min {A.naam}.</p>
  </details>
</section>

<section class="kaart" aria-label="Netto inkomen en marginale druk">
  <div class="kop-met-keuze">
    <h3 class="vraag">Netto inkomen en marginale druk</h3>
    <label>
      <span class="visueel-verborgen">Huishouden</span>
      <select bind:value={curveId}>
        {#each voorbeelden.curves as c (c.id)}<option value={c.id}>{c.label}</option>{/each}
      </select>
    </label>
  </div>
  {#snippet legendaLijnen()}
    <span
      ><i class="legenda-lijn" style="border-color: var(--zero); border-top-style: dashed"
      ></i>{BASISNAAM}</span
    >
    {#each curve.anders as l (l.k.id)}
      <span
        ><i
          class="legenda-lijn"
          style:border-color={l.soort === "scenario" ? "var(--accent)" : "var(--box3)"}
          style:border-top-style={l.soort === "scenario" ? "solid" : "dotted"}
          style:border-top-width={l.soort === "scenario" ? null : "3px"}
        ></i>{l.k.naam}</span
      >
    {/each}
  {/snippet}
  <div class="figuren-naast">
    <Figuur
      titel="Wat houdt dit huishouden over?"
      uitleg="Besteedbaar inkomen bij elk bruto inkomen. Een andere zorgpremie telt mee."
      legenda={legendaLijnen}
    >
      {#snippet grafiek()}
        <Lijnen
          x={curve.x}
          reeksen={reeksen("besteedbaar")}
          beschrijving="Besteedbaar inkomen bij elk bruto inkomen, basispad en de gekozen plannen"
        />
      {/snippet}
    </Figuur>
    <Figuur
      titel="Hoeveel gaat er af van een extra euro?"
      uitleg="Pieken laten de armoedeval zien."
      legenda={legendaLijnen}
    >
      {#snippet grafiek()}
        <Lijnen
          x={curve.x}
          reeksen={reeksen("marginaleDruk")}
          yEenheid="procent"
          yMin={-20}
          yMax={120}
          beschrijving="Marginale druk bij elk bruto inkomen, basispad en de gekozen plannen"
        />
      {/snippet}
    </Figuur>
  </div>
</section>

<WieBetaalt
  box1={belastingKeuze.m.uitkomst.belasting.box1}
  box3={belastingKeuze.m.uitkomst.belasting.box3}
  ontvangen={belastingKeuze.m.uitkomst.belasting.ontvangen}
  huishoudens={belastingKeuze.m.uitkomst.belasting.huishoudens}
  nu={belastingKeuze.id === BASISPAD ? null : basispad.belasting}
  nuNaam="het basispad"
  scenarioNaam={programmaVan(belastingKeuze)}
>
  {#snippet boven()}
    <div class="indeling" role="group" aria-label="Wie betaalt de belasting: kies">
      <span class="notitie">Bekijk bij</span>
      <button type="button" aria-pressed={belastingVan === "a"} onclick={() => (belastingVan = "a")}
        >{A.naam}</button
      >
      <button type="button" aria-pressed={belastingVan === "b"} onclick={() => (belastingVan = "b")}
        >{B.naam}</button
      >
    </div>
  {/snippet}
</WieBetaalt>

<section class="kaart" aria-labelledby="titel-overheid">
  <h3 class="vraag" id="titel-overheid">Wat betekent het voor de overheid?</h3>
  <p class="notitie">
    Effect per jaar in miljarden euro, tegen het basispad; plus = meer inkomsten of minder uitgaven. Alleen de
    maatregelen die we per huishouden doorrekenen: de dekking (bedrijven, uitgaven, zorg) en de maatregelen
    onder "Niet meegenomen" zitten er niet in. {verkiezing.cpb ? "Het CPB is leidend." : ""}
  </p>
  <Posten
    kolommen={twee.map((k) => ({ naam: k.naam, posten: k.m.uitkomst.posten, saldoMld: k.m.saldoMld }))}
  />
  <p class="notitie">
    Verschil: {B.naam} min {A.naam}. Een lagere zorgpremie is geen post van de overheid. Partijen betalen die
    meestal uit een hogere inkomensafhankelijke bijdrage; die zit niet in het model, ook niet voor AOW'ers en
    zelfstandigen die hem zelf betalen. Statische doorrekening op {getal(basispad.aantal)} modelhuishoudens die
    samen Nederland nabootsen.
    <a href={pad("methodiek")}>Hoe werkt het model en wat zit er niet in?</a>
  </p>
</section>

<style>
  h2 {
    font-size: 19px;
    margin: 0 0 8px;
  }
  .vraag {
    font-family: var(--f-body);
    font-size: 16px;
    margin: 0 0 4px;
  }
  .vergelijk-keuze {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 20px;
    margin: 8px 0 10px;
  }
  .vergelijk-keuze label,
  .vergelijk-keuze select {
    max-width: 100%;
  }
  /* position: relative houdt ook verborgen tekst binnen het schuifvak, zodat de pagina niet te breed wordt. */
  .tabel-wrap {
    overflow-x: auto;
    position: relative;
  }
  .tabel-wrap th,
  .tabel-wrap td:first-child {
    white-space: normal;
  }
  .tussenkop th {
    text-align: left;
    font-size: 12px;
    color: var(--muted);
    padding-top: 12px;
  }
  .naast-tabel {
    margin: 6px 0 0;
  }
  .naast-tabel summary {
    cursor: pointer;
    font-size: 13px;
  }
  .kop-met-keuze {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  }
  .kop-met-keuze label {
    flex: 1 1 260px;
    min-width: 0;
  }
  .kop-met-keuze select {
    width: 100%;
  }
  .indeling {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-bottom: 8px;
  }
  .indeling button {
    font-size: 13px;
    padding: 5px 10px;
  }
</style>
