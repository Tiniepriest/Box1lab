<script lang="ts">
  import {
    MODEL_VERSIE,
    codeerScenario,
    effectVoorHuishouden,
    huishoudenUitInvoer,
    invoerSchema,
    pasToe,
    partijWijzigingen,
    verschil,
    type Invoer,
    type Parameters,
    type Partij,
    type Verkiezing,
    type Voorbeelden,
  } from "@box1lab/engine";
  import { euroVerschil, getal, miljard, procent, procentVerschil } from "../../lib/format.ts";
  import { SITUATIE_GEWIJZIGD, leesInvoer, voorbeeldInvoer } from "../../lib/opslag.ts";
  import { pad } from "../../lib/pad.ts";
  import { REPO, meldFoutUrl } from "../../lib/project.ts";
  import Figuur from "../grafieken/Figuur.svelte";
  import StavenDivergent from "../grafieken/StavenDivergent.svelte";
  import JaarVergelijking from "../JaarVergelijking.svelte";
  import RegelWijzigingen from "../RegelWijzigingen.svelte";
  import type { RegelWijzigingen as Wijzigingen } from "../../lib/regelwijzigingen.ts";
  import type { Macro, VerkiezingData } from "../../lib/verkiezingen.ts";
  import Vergelijking from "./Vergelijking.svelte";

  let {
    params,
    verkiezing,
    partijen,
    macro,
    basispad,
    voorbeelden,
    preview,
    inLab = false,
    vooraf = null,
    wijzigingen = null,
  }: {
    params: Parameters;
    verkiezing: Verkiezing;
    partijen: Partij[];
    macro: Record<string, Macro>;
    basispad: VerkiezingData["basispad"];
    voorbeelden: Voorbeelden;
    preview: boolean;
    /** Het Scenariolab kan de partijen van deze verkiezing openen (fase 53, D-121). */
    inLab?: boolean;
    /**
     * Basispad in volgend jaar (zoals het Belastingplan): eerst wat dat met jou doet ten opzichte van nu (stap 1),
     * dan wat de partijen of routes daaraan veranderen (stap 2). D-064. Met `terug` is het het plan van dit jaar,
     * tegen de regels van vorig jaar (D-125).
     */
    vooraf?: { huidig: Parameters; terug?: boolean; nogNiet: string[]; geraamd: string[] } | null;
    /** De regels van nu en van het basispad naast elkaar, onder stap 1 (fase 41). */
    wijzigingen?: Wijzigingen | null;
  } = $props();

  // Woorden: bij een akkoord gaat het om routes en bronnen, bij een verkiezing om partijen en programma's.
  const akkoord = verkiezing.soort === "akkoord";
  // Aangenomen plan: geen routes meer, alleen wat het plan met jou doet (fase 31).
  const aangenomen = akkoord && verkiezing.aangenomen;
  const W = akkoord
    ? { een: "route", meer: "routes", Een: "Route", bron: "bron", Bron: "Bron" }
    : { een: "partij", meer: "partijen", Een: "Partij", bron: "programma", Bron: "Programma" };

  // De situatie uit de kolom "Gerekend met" (D-064), of een voorbeeld; rekent mee als je hem aanpast.
  // Het voorbeeld verdient modaal van dit jaar, net als in de kolom ernaast.
  const voorbeeld = () => voorbeeldInvoer(vooraf?.huidig ?? params);
  let invoer = $state<Invoer>(voorbeeld());
  let eigen = $state(false);
  $effect(() => {
    const lees = () => {
      const eigenInvoer = leesInvoer();
      eigen = eigenInvoer !== null;
      invoer = eigenInvoer ?? voorbeeld();
    };
    lees();
    window.addEventListener(SITUATIE_GEWIJZIGD, lees);
    return () => window.removeEventListener(SITUATIE_GEWIJZIGD, lees);
  });

  const samen = $derived(invoer.personen.length > 1 || invoer.kinderen.length > 0);

  let sorteren = $state<"alfabet" | "uitkomst">("alfabet");

  const geldig = $derived(invoerSchema.safeParse($state.snapshot(invoer)));
  const effecten = $derived.by(() => {
    if (!geldig.success) return [];
    const h = huishoudenUitInvoer(geldig.data, params);
    const lijst = partijen.map((p) => ({ partij: p, ...effectVoorHuishouden(h, params, p) }));
    return sorteren === "uitkomst" ? [...lijst].sort((a, b) => b.totaal - a.totaal) : lijst;
  });

  const CATEGORIE: Record<string, string> = {
    belasting: "Belasting",
    toeslagen: "Toeslagen",
    zorg: "Zorg",
    wonen: "Wonen",
    uitkeringen: "Uitkeringen",
  };
  const ZEKERHEID: Record<string, string> = {
    hoog: "Zeker: de bron noemt een bedrag",
    middel: "Redelijk zeker: uitwerking door ons ingevuld",
    laag: "Onzeker: vertaling is een aanname",
  };

  function bronLink(p: Partij, document: string): string {
    return document === "programma" ? p.programma.url : (p.bronnen[document] ?? p.programma.url);
  }

  const achteruit = (m: Macro) => m.uitkomst.winnaars[0]! + m.uitkomst.winnaars[1]!;
  const vooruit = (m: Macro) => m.uitkomst.winnaars[3]! + m.uitkomst.winnaars[4]!;
</script>

<div class="verkiezingen">
  {#if verkiezing.fictief}
    <p class="waarschuwing fictief" role="note">
      <strong>Dit is een voorbeeld met fictieve partijen.</strong> De partijen op deze pagina bestaan niet; hun
      "programma's" zijn verzonnen om deze pagina te testen.
    </p>
  {/if}
  {#if vooraf}
    <JaarVergelijking
      params={vooraf.huidig}
      volgend={{ params, nogNiet: vooraf.nogNiet, geraamd: vooraf.geraamd }}
      {invoer}
      titel={vooraf.terug
        ? `Wat veranderde er voor ${samen ? "jullie" : "jou"}?`
        : aangenomen
          ? `Wat doet het plan met ${samen ? "jullie" : "jou"}?`
          : `Stap 1: wat doet het plan van het kabinet met ${samen ? "jullie" : "jou"}?`}
    />
    {#if wijzigingen}<RegelWijzigingen {wijzigingen} terug={vooraf.terug} />{/if}
    {#if !aangenomen}<h2 class="stapkop">Stap 2: wat veranderen de {W.meer} daaraan?</h2>{/if}
  {/if}
  {#if aangenomen}
    <!-- Geen routes meer: alleen de vergelijking met dit jaar hierboven. -->
  {:else if !verkiezing.vierOgen}
    <p class="waarschuwing" role="note">
      <strong>Niet onafhankelijk gecontroleerd.</strong> De vertaling van de wensen naar maatregelen is door Box1lab
      gemaakt en niet door een tweede persoon nagekeken. Bij elke maatregel staat hoe zeker die vertaling is en
      waarom.
    </p>
  {/if}
  {#if preview}
    <p class="waarschuwing" role="note">
      Previewmodus: ook partijen die nog niet gecontroleerd zijn, staan hieronder.
    </p>
  {/if}

  {#if aangenomen}
    <!-- Geen routes. -->
  {:else if !geldig.success}
    <p class="waarschuwing">Vul alle velden in met een getal (0 mag ook).</p>
  {:else if effecten.length === 0}
    <p class="notitie">Er zijn nog geen {W.meer} gepubliceerd.</p>
  {:else}
    <div class="kaart">
      <Figuur
        titel="Wat betekenen de plannen voor jouw huishouden?"
        uitleg={`Verandering van het besteedbaar inkomen per jaar ten opzichte van het basispad. Alleen maatregelen die het model kan doorrekenen; zie per ${W.een} wat niet is meegenomen.`}
      >
        {#snippet legenda()}
          <span><i class="legenda-blok" style="background: var(--gain)"></i>meer te besteden</span>
          <span><i class="legenda-blok" style="background: var(--loss)"></i>minder te besteden</span>
          <span class="sorteren">
            Volgorde:
            <button type="button" aria-pressed={sorteren === "alfabet"} onclick={() => (sorteren = "alfabet")}
              >alfabet</button
            >
            <button
              type="button"
              aria-pressed={sorteren === "uitkomst"}
              onclick={() => (sorteren = "uitkomst")}>uitkomst</button
            >
          </span>
        {/snippet}
        {#snippet grafiek()}
          <StavenDivergent
            rijen={effecten.map((e) => ({
              label: e.partij.naam,
              sub: `${e.partij.maatregelen.length} maatregelen doorgerekend`,
              waarde: e.totaal,
              tekst: `${euroVerschil(e.totaal)} per jaar`,
              tip: [
                e.partij.naam,
                `${euroVerschil(e.totaal)} per jaar`,
                `${euroVerschil(e.totaal / 12)} per maand`,
              ],
            }))}
            asLabel={(v) => euroVerschil(v)}
            drempel={25}
            labelBreedte={190}
            beschrijving={`Verandering van het besteedbaar inkomen per ${W.een}`}
          />
        {/snippet}
        {#snippet tabel()}
          <table class="data">
            <thead><tr><th>{W.Een}</th><th>Per jaar</th><th>Per maand</th></tr></thead>
            <tbody>
              {#each effecten as e (e.partij.id)}
                <tr>
                  <td>{e.partij.naam}</td>
                  <td class="num">{euroVerschil(e.totaal)}</td>
                  <td class="num">{euroVerschil(e.totaal / 12)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        {/snippet}
      </Figuur>
    </div>

    <section class="kaart" aria-labelledby="titel-op-een-rij">
      <h2 id="titel-op-een-rij">Alle {W.meer} op een rij</h2>
      <p class="notitie">
        Voor Nederland, tegen het basispad. {verkiezing.cpb
          ? "De koopkracht komt van het CPB, met het hele programma. De andere cijfers komen van Box1lab: alleen de maatregelen die we doorrekenen, zonder de dekking."
          : "Alleen de maatregelen die we doorrekenen, zonder de dekking."}
      </p>
      <div class="tabel-wrap">
        <table class="data op-een-rij">
          <thead>
            <tr>
              <th>{W.Een}</th>
              <th>Voor jou, per jaar</th>
              {#if verkiezing.cpb}<th>Koopkracht (CPB)</th>{/if}
              <th>Overheid per saldo</th>
              <th>Achteruit</th>
              <th>Vooruit</th>
              <th>Onder de armoedegrens</th>
              <th>Gini</th>
            </tr>
          </thead>
          <tbody>
            <tr class="basispad">
              <td>Basispad</td>
              <td class="num">–</td>
              {#if verkiezing.cpb}<td class="num">{procentVerschil(verkiezing.cpb.basispad.koopkracht)}</td
                >{/if}
              <td class="num">–</td>
              <td class="num">–</td>
              <td class="num">–</td>
              <td class="num">{procent(basispad.macro.armoede)}</td>
              <td class="num">{getal(basispad.macro.gini, 3)}</td>
            </tr>
            {#each effecten as e (e.partij.id)}
              {@const m = macro[e.partij.id]!}
              <tr>
                <td>{e.partij.naam}</td>
                <td class="num">{euroVerschil(e.totaal)}</td>
                {#if verkiezing.cpb}<td class="num"
                    >{e.partij.cpb ? procentVerschil(e.partij.cpb.koopkracht) : "–"}</td
                  >{/if}
                <td class="num" class:achteruit={m.saldoMld < -0.05}>{miljard(m.saldoMld)}</td>
                <td class="num achteruit">{getal(achteruit(m))}%</td>
                <td class="num vooruit">{getal(vooruit(m))}%</td>
                <td class="num">{procent(m.armoede)}</td>
                <td class="num">{getal(m.gini, 3)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="notitie">
        Achteruit en vooruit: aandeel van alle personen met meer dan {getal(
          params.methodiek.winnaarsGrenzen[2]!,
        )}% verschil in besteedbaar inkomen. Een andere zorgpremie telt mee. Overheid: plus is meer inkomsten
        of minder uitgaven. Hieronder kun je twee {W.meer} naast elkaar zetten.
      </p>
    </section>

    <section class="partijen" aria-label="Per {W.een}">
      {#each effecten as e (e.partij.id)}
        {@const m = macro[e.partij.id]!}
        <details class="kaart partij">
          <summary>
            <span class="naam">{e.partij.naam}</span>
            <span class="num" class:vooruit={e.totaal > 25} class:achteruit={e.totaal < -25}
              >{euroVerschil(e.totaal)} per jaar</span
            >
            {#if e.partij.status !== "gepubliceerd"}<span class="status">{e.partij.status}</span>{/if}
            {#if e.partij.noot}<span class="status">let op</span>{/if}
          </summary>

          {#if e.partij.noot}<p class="noot" role="note"><strong>Let op.</strong> {e.partij.noot}</p>{/if}
          <h3>Maatregelen en wat ze voor jou betekenen</h3>
          <div class="tabel-wrap">
            <table class="data maatregelen">
              <thead
                ><tr><th>Maatregel</th><th>Onderwerp</th><th>Voor jou</th><th>Bron</th><th>Zekerheid</th></tr
                ></thead
              >
              <tbody>
                {#each e.perMaatregel as pm (pm.maatregel.id)}
                  <tr>
                    <td class="tekst">
                      {pm.maatregel.omschrijving}
                      {#if pm.maatregel.toelichting}<br /><span class="notitie"
                          >{pm.maatregel.toelichting}</span
                        >{/if}
                    </td>
                    <td>{CATEGORIE[pm.maatregel.categorie]}</td>
                    <td class="num">{euroVerschil(pm.effect)}</td>
                    <td class="tekst">
                      <a href={bronLink(e.partij, pm.maatregel.bron.document)} rel="noopener"
                        >{pm.maatregel.bron.document === "programma" ? W.bron : pm.maatregel.bron.document},
                        p. {pm.maatregel.bron.pagina}</a
                      >
                      {#if pm.maatregel.bron.citaat}<br /><q class="notitie">{pm.maatregel.bron.citaat}</q
                        >{/if}
                    </td>
                    <td class="tekst">{ZEKERHEID[pm.maatregel.zekerheid]}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>

          {#if e.partij.niet_gemodelleerd.length}
            <h3>Niet meegenomen</h3>
            <ul>
              {#each e.partij.niet_gemodelleerd as n (n)}<li>{n}</li>{/each}
            </ul>
          {/if}

          {#if inLab && e.partij.maatregelen.length}
            <p>
              <a
                href={`${pad("lab")}#${codeerScenario(verschil(params, pasToe(params, partijWijzigingen(e.partij))), verkiezing.id)}`}
                >Open {e.partij.naam} in het Scenariolab</a
              >: bekijk alle grafieken en pas het programma zelf aan.
            </p>
          {/if}

          <h3>Wat doet het voor Nederland?</h3>
          {#if verkiezing.cpb && e.partij.cpb}
            {@const cb = verkiezing.cpb.basispad}
            {@const cp = e.partij.cpb}
            <p class="notitie">
              Koopkracht per jaar in 2027 tot en met 2030 volgens het CPB, met het hele programma. De helft
              van de huishoudens zit boven dit cijfer en de helft eronder.
            </p>
            <div class="tabel-wrap">
              <table class="data">
                <thead><tr><th>Inkomen</th><th>Zonder nieuw beleid</th><th>{e.partij.naam}</th></tr></thead>
                <tbody>
                  <tr
                    ><td>Alle huishoudens</td><td class="num">{procentVerschil(cb.koopkracht)}</td><td
                      class="num">{procentVerschil(cp.koopkracht)}</td
                    ></tr
                  >
                  {#each verkiezing.cpb.groepen as g, i (g)}
                    <tr
                      ><td>{g}</td><td class="num">{procentVerschil(cb.perGroep[i]!)}</td><td class="num"
                        >{procentVerschil(cp.perGroep[i]!)}</td
                      ></tr
                    >
                  {/each}
                  <tr
                    ><td>Mensen in armoede in 2030</td><td class="num">{procent(cb.armoede)}</td><td
                      class="num">{procent(cp.armoede)}</td
                    ></tr
                  >
                </tbody>
              </table>
            </div>
          {:else}
            <div class="kerngetallen klein">
              <div class="kerngetal">
                <div class="l">Overheid per saldo</div>
                <div class="w">{miljard(m.saldoMld)}</div>
              </div>
              <div class="kerngetal">
                <div class="l">Onder de armoedegrens</div>
                <div class="w">{procent(m.armoedeNu)} → {procent(m.armoede)}</div>
              </div>
              <div class="kerngetal">
                <div class="l">Gini</div>
                <div class="w">{getal(m.giniNu, 3)} → {getal(m.gini, 3)}</div>
                <div class="t">
                  In de wereld: plek {m.giniPlekNu} → {m.giniPlek} van {m.landen} landen (1 = gelijkst)
                </div>
              </div>
            </div>
            <table class="data decielen">
              <thead
                ><tr
                  ><th>Inkomensgroep</th>{#each m.decielen as _, i (i)}<th>{i + 1}</th>{/each}</tr
                ></thead
              >
              <tbody
                ><tr
                  ><td>Verandering</td>{#each m.decielen as d, i (i)}<td class="num">{procentVerschil(d)}</td
                    >{/each}</tr
                ></tbody
              >
            </table>
          {/if}

          <p class="notitie">
            {verkiezing.cpb ? "Bron" : W.Bron}:
            <a href={e.partij.programma.url} rel="noopener">{e.partij.programma.titel}</a>, geraadpleegd op
            {new Date(e.partij.programma.geraadpleegd).toLocaleDateString("nl-NL", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}.
            {#if e.partij.gecontroleerd_door}Gecontroleerd door {e.partij.gecontroleerd_door}.{/if}
          </p>
        </details>
      {/each}
    </section>

    <Vergelijking
      {params}
      {verkiezing}
      {partijen}
      {macro}
      {basispad}
      {voorbeelden}
      {invoer}
      {eigen}
      woorden={W}
    />
  {/if}

  <section class="kaart disclaimer" aria-label="Belangrijk">
    <h2>Belangrijk om te weten</h2>
    <ul>
      <li>
        <strong>{akkoord ? "Geen oordeel." : "Geen stemadvies."}</strong> Deze pagina laat alleen zien wat de doorrekenbare
        plannen doen voor inkomens.
      </li>
      {#if !aangenomen}
        <li>
          <strong>Vereenvoudigd.</strong> Niet alle maatregelen zijn door te rekenen; per {W.een} staat wat er niet
          in zit.
          {akkoord
            ? "De dekking (box 2, bezuinigingen) zit er meestal niet in; het saldo voor de overheid is dus zonder dekking."
            : "Het CPB (Keuzes in Kaart) is leidend."}
        </li>
        {#if verkiezing.cpb}
          <li>
            <strong>Ruwer dan het CPB.</strong> Elke partij heeft ook maatregelen die we niet per huishouden kunnen
            berekenen, zoals een hoger eigen risico. Onze bedragen kunnen daardoor te gunstig zijn, bij de ene partij
            meer dan bij de andere.
          </li>
          {#if verkiezing.cpb.aantalPartijen}
            <li>
              <strong>Niet alle partijen.</strong>
              {partijen.length >= verkiezing.cpb.aantalPartijen
                ? `Hier staan alle ${verkiezing.cpb.aantalPartijen} partijen die hun programma door het CPB lieten doorrekenen.`
                : `Hier staan ${partijen.length} van de ${verkiezing.cpb.aantalPartijen} partijen die hun programma door het CPB lieten doorrekenen.`}
              {verkiezing.cpb.nietMeegedaan ?? ""}
              {partijen.length < verkiezing.cpb.aantalPartijen ? (verkiezing.cpb.nietGepubliceerd ?? "") : ""}
            </li>
          {/if}
        {/if}
      {/if}
      <li><strong>Basispad.</strong> {verkiezing.basispad.toelichting}</li>
      <li>
        Hoe we plannen vertalen, staat in de <a href="{REPO}/blob/main/docs/METHODIEK-VERKIEZINGEN.md"
          >methodiek</a
        >. Zie je een fout?
        <a href={meldFoutUrl(`parameterjaar ${params.jaar}, model ${MODEL_VERSIE}`)} data-meldfout>Meld het</a
        >.
      </li>
    </ul>
    <p class="notitie"><a href={pad("methodiek")}>Hoe rekent Box1lab?</a></p>
  </section>

  <!-- De achtergrond onderaan en dicht: eerst wat het voor jou betekent (fase 41). -->
  {#if verkiezing.uitleg || verkiezing.noot}
    <details class="kaart achtergrond">
      <summary>Achtergrond: hoe {verkiezing.naam} tot stand kwam</summary>
      {#if verkiezing.uitleg}<p>{verkiezing.uitleg}</p>{/if}
      {#if verkiezing.noot}
        <p class="noot"><strong>{verkiezing.noot.titel}</strong> {verkiezing.noot.tekst}</p>
      {/if}
    </details>
  {/if}
</div>

<style>
  .verkiezingen {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .achtergrond summary {
    cursor: pointer;
    font-weight: 600;
  }
  .achtergrond p {
    margin: 10px 0 0;
    max-width: 75ch;
  }
  .noot {
    border-left: 4px solid var(--accent);
    padding-left: 12px;
  }
  .fictief {
    font-size: 15px;
  }
  .partij summary {
    cursor: pointer;
  }
  .stapkop {
    font-size: 22px;
    margin: 12px 0 0;
  }
  .sorteren {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    margin-left: auto;
  }
  .sorteren button {
    font-size: 12px;
    padding: 3px 8px;
  }
  .partijen {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .partij summary {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 16px;
    align-items: baseline;
    font-size: 17px;
  }
  .partij .naam {
    font-weight: 600;
  }
  .status {
    font-size: 12px;
    background: var(--warn-bg);
    color: var(--warn);
    border-radius: 4px;
    padding: 1px 6px;
  }
  h3 {
    font-family: var(--f-body);
    font-size: 15px;
    margin: 18px 0 6px;
  }
  h2 {
    font-size: 19px;
    margin: 0 0 8px;
  }
  .maatregelen td.tekst {
    white-space: normal;
    min-width: 160px;
  }
  .klein {
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    margin-bottom: 10px;
  }
  .klein .w {
    font-size: 17px;
  }
  .decielen {
    font-size: 12px;
  }
  .tabel-wrap,
  .decielen {
    overflow-x: auto;
    display: block;
  }
  /* Lange namen (zoals "Route JA21, BBB en SGP") mogen in de kop afbreken, zodat de tabel op een telefoon past. */
  .tabel-wrap th,
  .tabel-wrap td:first-child {
    white-space: normal;
  }
  .op-een-rij .basispad td {
    color: var(--muted);
  }
  .disclaimer ul {
    margin: 0;
    padding-left: 18px;
  }
</style>
