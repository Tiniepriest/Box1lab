<script lang="ts">
  import {
    POSTEN,
    berekenHuishouden,
    codeerScenario,
    decodeerScenario,
    giniWereldPlek,
    huishoudenUitInvoer,
    indelingen,
    inkomenscurve,
    invoerSchema,
    leesParameter,
    maakHuishouden,
    pasToe,
    statisch,
    verschil,
    type GiniLanden,
    type Huishouden,
    type Kalibratie,
    type Knop,
    type LabKnoppen,
    type Parameters,
    type PensioenHulp,
    type PostId,
    type Preset,
    type Voorbeelden,
    type Wijziging,
  } from "@box1lab/engine";
  import { euro, euroVerschil, getal, miljard, procent, procentVerschil } from "../../lib/format.ts";
  import {
    maakBudgetneutraal,
    simuleerScenario,
    startRekenen,
    type BasisSamenvatting,
    type UitkomstSamenvatting,
  } from "../../lib/rekenen.ts";
  import { voorbeeldInvoer } from "../../lib/opslag.ts";
  import JouwEffect from "../JouwEffect.svelte";
  import Situatie from "../Situatie.svelte";
  import { pad } from "../../lib/pad.ts";
  import Figuur from "../grafieken/Figuur.svelte";
  import Gestapeld, { KLASSEN } from "../grafieken/Gestapeld.svelte";
  import Lijnen from "../grafieken/Lijnen.svelte";
  import StavenDivergent from "../grafieken/StavenDivergent.svelte";
  import WieBetaalt from "./WieBetaalt.svelte";
  import Info from "../Info.svelte";

  let {
    params,
    kalibratie,
    populatieUrl,
    presets,
    knoppen,
    voorbeelden,
    giniLanden,
    pensioenHulp = null,
  }: {
    params: Parameters;
    kalibratie: Kalibratie;
    populatieUrl: string;
    presets: Preset[];
    knoppen: LabKnoppen;
    voorbeelden: Voorbeelden;
    /** Gini-index per land (Wereldbank), voor de plek van Nederland in de wereld. */
    giniLanden: GiniLanden;
    /** Voor de rekenhulp bij de pensioenpremie in het formulier (D-104). */
    pensioenHulp?: PensioenHulp | null;
  } = $props();

  // ---------- Scenario ----------
  /** Diepe kopie. De parameters zijn gewone JSON; structuredClone werkt niet op Svelte-proxies. */
  const kloon = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

  let scenario = $state<Parameters>(kloon(params));
  let basis = $state<BasisSamenvatting | null>(null);
  let uitkomst = $state<UitkomstSamenvatting | null>(null);
  /** Plek van Nederland in de wereld op de Gini, nu en met het scenario (D-097). */
  const giniPlek = $derived(
    basis && uitkomst
      ? {
          nu: giniWereldPlek(giniLanden, basis.gini, basis.gini),
          scenario: giniWereldPlek(giniLanden, uitkomst.gini, basis.gini),
        }
      : null,
  );
  let laadFout = $state("");
  let melding = $state("");
  let deelMelding = $state("");

  $effect(() => {
    startRekenen(params, kalibratie, populatieUrl).then(
      (b) => (basis = b),
      (e: Error) => (laadFout = e.message),
    );
  });

  // Op een telefoon is het instellingenpaneel dicht tot je het opent (met CSS, zodat de pagina niet verspringt).
  let paneelOpen = $state(false);

  // Scenario uit de link openen.
  $effect(() => {
    if (location.hash.length > 1) {
      try {
        scenario = kloon(pasToe(params, decodeerScenario(location.hash, params)));
      } catch (e) {
        melding = (e as Error).message;
      }
    }
  });

  const toestand = $derived.by(() => {
    try {
      const w = verschil(params, $state.snapshot(scenario));
      return { w, p: pasToe(params, w, "scenario"), fout: "" };
    } catch (e) {
      return { w: [] as Wijziging[], p: params, fout: (e as Error).message };
    }
  });

  const code = $derived(codeerScenario(toestand.w));

  $effect(() => {
    const nieuw = toestand.w.length ? `#${code}` : " ";
    if (nieuw.trim() !== location.hash)
      history.replaceState(null, "", nieuw === " " ? location.pathname : nieuw);
  });

  const presetCodes = $derived(
    presets.map((pr) => ({
      id: pr.id,
      code: codeerScenario(verschil(params, pasToe(params, pr.wijzigingen))),
    })),
  );
  const actievePreset = $derived(presetCodes.find((pc) => pc.code === code)?.id ?? null);

  function kiesPreset(pr: Preset) {
    scenario = kloon(pasToe(params, pr.wijzigingen));
    melding = "";
  }

  function waarde(k: Knop): number | boolean {
    return leesParameter(scenario, k.parameter) as number | boolean;
  }
  function zet(k: Knop, v: number | boolean) {
    const delen = k.parameter.split(".");
    const laatste = delen.pop()!;
    let o = scenario as unknown as Record<string, unknown>;
    for (const d of delen) o = o[d] as Record<string, unknown>;
    o[laatste] = v;
  }
  function knopTekst(k: Knop, v: number | boolean): string {
    if (typeof v === "boolean") return v ? "aan" : "uit";
    switch (k.eenheid) {
      case "niveau":
        return v === 0 ? "afgeschaft" : procent(v, 0);
      case "procent":
        return procent(v, 2);
      case "euro":
        return euro(v);
      case "euroPerMaand":
        return `${euro(v)} p/m`;
      default:
        return getal(v, 2);
    }
  }

  // Schijven
  function schijfErbij() {
    const s = scenario.box1.schijven;
    const laatste = s[s.length - 1]!;
    const vorige = s.length > 1 ? (s[s.length - 2]!.tot ?? 0) : scenario.box1.vrijstelling;
    laatste.tot = Math.max(vorige + 20000, 100000);
    s.push({ tot: null, tarief: laatste.tarief + 5 });
  }
  function schijfWeg(i: number) {
    scenario.box1.schijven.splice(i, 1);
    scenario.box1.schijven[scenario.box1.schijven.length - 1]!.tot = null;
  }

  // Budgetneutraal
  let neutraalMelding = $state("");
  let bezig = $state(false);
  async function neutraal(via: "vrijstelling" | "tarieven") {
    if (!basis) return;
    bezig = true;
    neutraalMelding = "Bezig met rekenen…";
    const o = await maakBudgetneutraal(toestand.p, via).finally(() => (bezig = false));
    if (!o.gelukt) {
      neutraalMelding = o.reden;
      return;
    }
    const nieuw = kloon(o.params);
    if (via === "vrijstelling") {
      nieuw.box1.vrijstelling = Math.round(nieuw.box1.vrijstelling / 100) * 100;
      neutraalMelding = `Vrijstelling op ${euro(nieuw.box1.vrijstelling)} gezet.`;
    } else {
      nieuw.box1.schijven = nieuw.box1.schijven.map((s) => ({
        ...s,
        tarief: Math.round(s.tarief * 100) / 100,
      }));
      neutraalMelding = `Alle tarieven vermenigvuldigd met ${getal(o.waarde, 3)}.`;
    }
    scenario = nieuw;
  }

  async function kopieerLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      deelMelding = "Link gekopieerd.";
    } catch {
      deelMelding = "Kopieer de link uit de adresbalk.";
    }
  }

  // ---------- Uitkomsten ----------
  // Rekenen gebeurt in de rekenwerker; bij snel schuiven telt alleen het laatste antwoord.
  $effect(() => {
    const p = toestand.p;
    if (!basis || toestand.fout) return;
    simuleerScenario(p).then((u) => {
      if (u) uitkomst = u;
    });
  });
  /** Uitleg achter de (i) bij een post in "Wat betekent het voor de overheid?". */
  const postInfo = $derived.by((): Partial<Record<PostId, string[]>> => {
    const info: Partial<Record<PostId, string[]>> = {
      uitkeringen: [
        "Wat de AOW, de bijstand en de WW en WIA meer of minder kosten.",
        "Dat komt door de netto-koppeling: verandert de belasting, dan past de overheid het bruto bedrag aan zodat het netto bedrag gelijk blijft (knoppen bij 'Uitkeringen en gedrag').",
        "En door een basisinkomen: dat vervangt een deel van de AOW en de bijstand. Dat is een besparing.",
      ],
    };
    const bedrag = toestand.p.basisinkomen.perVolwassenePerMaand;
    if (basis && uitkomst && bedrag > 0) {
      const totaal = miljard(Math.abs(uitkomst.posten.basisinkomen)).replace("+", "");
      info.basisinkomen = [
        `${getal(basis.volwassenen / 1e6, 1)} miljoen volwassenen (${params.zorg.volwassenVanaf} jaar en ouder) krijgen elk ${euro(bedrag)} per maand. Samen is dat ${totaal} per jaar.`,
        "Dat is het bedrag vóór de besparing. De AOW en de bijstand gaan omlaag, omdat het basisinkomen een deel ervan vervangt: dat staat bij 'Uitkeringen en AOW'. Over die lagere uitkeringen komt ook minder belasting en Zvw-bijdrage binnen: dat staat bij box 1 en de Zvw.",
        "Alleen mensen in een gewoon huishouden tellen mee, zoals in de inkomenscijfers van het CBS. Bewoners van bijvoorbeeld een verpleeghuis niet.",
        "We gaan ervan uit dat mensen evenveel blijven werken. Het gedragseffect onder 'Meer instellingen' gaat alleen over de tarieven.",
        "Het basisinkomen telt niet mee voor de toeslagen, dus die veranderen er niet door.",
      ];
    }
    return info;
  });
  /** Nog niets veranderd: dan tonen we geen blokken vol nullen, maar een uitnodiging om te beginnen. */
  const leeg = $derived(!toestand.w.length);
  const achteruit = $derived(uitkomst ? uitkomst.winnaars[0]! + uitkomst.winnaars[1]! : 0);
  const gelijk = $derived(uitkomst ? uitkomst.winnaars[2]! : 0);
  const vooruit = $derived(uitkomst ? uitkomst.winnaars[3]! + uitkomst.winnaars[4]! : 0);
  const kernzin = $derived.by(() => {
    if (!uitkomst) return "";
    if (!toestand.w.length)
      return "Dit is het huidige stelsel. Verander een instelling of kies een voorstel.";
    const saldo = uitkomst.saldoMld;
    const overheid =
      Math.abs(saldo) < 0.05
        ? "de overheid speelt quitte"
        : saldo > 0
          ? `de overheid houdt ${miljard(saldo).replace("+", "")} per jaar over`
          : `het kost de overheid ${miljard(-saldo).replace("+", "")} per jaar`;
    return `Met dit scenario gaat ${getal(achteruit)}% van de mensen erop achteruit en ${getal(vooruit)}% erop vooruit; ${overheid}.`;
  });

  // Per groep: de tien inkomensgroepen of een van de brede indelingen (D-094).
  const INDELINGEN = indelingen(params);
  let indelingId = $state("inkomen");
  const indeling = $derived(INDELINGEN.find((x) => x.id === indelingId) ?? null);
  const groepRijen = $derived.by(() => {
    if (!uitkomst) return [];
    if (!indeling)
      return uitkomst.decielen.map((e, i) => ({
        label: `Groep ${i + 1}`,
        kort: `Groep ${i + 1}`,
        sub: i === 0 ? "laagste inkomens" : i === 9 ? "hoogste inkomens" : undefined,
        e,
      }));
    const effecten = uitkomst.groepen[INDELINGEN.indexOf(indeling)]!;
    return indeling.groepen
      .map((g, i) => ({ ...g, sub: `${getal(effecten[i]!.omvang, 0)}% van de mensen`, e: effecten[i]! }))
      .filter((r) => r.e.omvang > 0);
  });

  // Curves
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
    const nu = inkomenscurve(maak, params, params, x, 1000);
    const sc = inkomenscurve(maak, toestand.p, params, x, 1000);
    return { x, nu, sc };
  });

  // Jouw situatie (kolom links en "Wat betekent dit voor jou?") en de voorbeeldhuishoudens, met "jij" als je die hebt.
  let invoer = $state(voorbeeldInvoer(params));
  let eigen = $state(false);
  const jij = $derived.by(() => {
    if (!eigen) return null;
    const geldig = invoerSchema.safeParse($state.snapshot(invoer));
    return geldig.success ? huishoudenUitInvoer(geldig.data, params) : null;
  });
  const huishoudens = $derived.by(() => {
    const alle: { label: string; sub: string; h: Huishouden; jij?: boolean }[] = voorbeelden.huishoudens.map(
      (v) => ({ label: v.label, sub: v.omschrijving, h: maakHuishouden(v.invoer, params) }),
    );
    // Je eigen situatie doet mee, als je die hebt ingevuld.
    if (jij) alle.push({ label: "Jij", sub: "Jouw situatie", h: jij, jij: true });
    // Van meeste achteruit naar meeste vooruit; bij gelijke uitkomst in de volgorde van het bestand.
    return alle
      .map((x) => {
        const a = berekenHuishouden(x.h, params);
        // Statisch: het gedragseffect hoort bij de bevolkingscijfers, niet bij één huishouden.
        const b = toestand.p === params ? a : berekenHuishouden(x.h, statisch(toestand.p), params);
        return { ...x, a, b, d: b.besteedbaar - a.besteedbaar };
      })
      .sort((p, q) => p.d - q.d);
  });

  const groepenBasis = $derived(
    knoppen.groepen
      .map((g) => ({ ...g, knoppen: g.knoppen.filter((k) => !k.gevorderd) }))
      .filter((g) => g.knoppen.length),
  );
  const groepenGevorderd = $derived(
    knoppen.groepen
      .map((g) => ({ ...g, knoppen: g.knoppen.filter((k) => k.gevorderd) }))
      .filter((g) => g.knoppen.length),
  );
</script>

{#snippet knopVeld(k: Knop)}
  {@const v = waarde(k)}
  {#if k.eenheid === "aanUit"}
    <div class="schakelaar-rij">
      <label class="schakelaar">
        <input type="checkbox" checked={v as boolean} onchange={(e) => zet(k, e.currentTarget.checked)} />
        <span>{k.label}</span>
      </label>
      {#if k.info}<Info tekst={k.info} label="Uitleg bij {k.label}" />{/if}
    </div>
  {:else}
    <div class="schuif">
      <span class="schuif-kop"
        ><label for="k-{k.parameter}">{k.label} <span class="huidig">{knopTekst(k, v)}</span></label
        >{#if k.info}<Info tekst={k.info} label="Uitleg bij {k.label}" />{/if}</span
      >
      <input
        id="k-{k.parameter}"
        type="range"
        min={k.min}
        max={k.max}
        step={k.stap}
        value={v as number}
        oninput={(e) => zet(k, Number(e.currentTarget.value))}
      />
      <input
        type="number"
        min={k.min}
        max={k.max}
        step={k.stap}
        value={v as number}
        aria-label={k.label}
        onchange={(e) => zet(k, Number(e.currentTarget.value))}
      />
    </div>
  {/if}
  {#if k.uitleg}<p class="notitie knop-uitleg">{k.uitleg}</p>{/if}
{/snippet}

<div class="lab">
  <div class="links">
    <Situatie {params} bind:invoer bind:eigen zelfstandig={false} {pensioenHulp} />
    <aside class="instellingen kaart" aria-label="Instellingen">
      <button
        type="button"
        class="paneel-knop"
        aria-expanded={paneelOpen}
        aria-controls="lab-instellingen"
        onclick={() => (paneelOpen = !paneelOpen)}
        >{paneelOpen ? "Instellingen verbergen" : "Instellingen aanpassen"}</button
      >
      <div id="lab-instellingen" class="paneel-inhoud" class:open={paneelOpen}>
        <div class="groep">
          <h2 class="groepkop">Begin bij een voorstel</h2>
          <div class="presets">
            {#each presets as pr (pr.id)}
              <button
                type="button"
                aria-pressed={actievePreset === pr.id}
                onclick={() => kiesPreset(pr)}
                title={pr.omschrijving}>{pr.naam}</button
              >
            {/each}
          </div>
        </div>

        <div class="groep">
          <h2 class="groepkop">Schijven box 1</h2>
          <table class="schijven">
            <thead
              ><tr
                ><th>Inkomen tot</th><th>Tarief</th><th><span class="visueel-verborgen">Verwijder</span></th
                ></tr
              ></thead
            >
            <tbody>
              {#each scenario.box1.schijven as s, i (i)}
                <tr>
                  <td>
                    {#if s.tot === null}<span class="notitie">en hoger</span>{:else}
                      <input
                        type="number"
                        step="1000"
                        min="0"
                        bind:value={s.tot}
                        aria-label="Schijf {i + 1} tot"
                      />
                    {/if}
                  </td>
                  <td
                    ><input
                      type="number"
                      step="0.05"
                      min="0"
                      max="100"
                      bind:value={s.tarief}
                      aria-label="Tarief schijf {i + 1}"
                    /></td
                  >
                  <td>
                    {#if scenario.box1.schijven.length > 1}
                      <button
                        type="button"
                        class="stil"
                        onclick={() => schijfWeg(i)}
                        aria-label="Verwijder schijf {i + 1}">×</button
                      >
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
          <button type="button" class="stil" onclick={schijfErbij}>+ schijf</button>
        </div>

        {#each groepenBasis as g (g.id)}
          <div class="groep">
            <h2 class="groepkop">{g.titel}</h2>
            {#if g.uitleg}<p class="notitie">{g.uitleg}</p>{/if}
            {#each g.knoppen as k (k.parameter)}{@render knopVeld(k)}{/each}
          </div>
        {/each}

        <details class="gevorderd">
          <summary>Meer instellingen</summary>
          {#each groepenGevorderd as g (g.id)}
            <div class="groep">
              <h2 class="groepkop">{g.titel}</h2>
              {#each g.knoppen as k (k.parameter)}{@render knopVeld(k)}{/each}
            </div>
          {/each}
        </details>

        <div class="groep">
          <h2 class="groepkop">Budgetneutraal maken</h2>
          <div class="knoppenrij">
            <button type="button" disabled={!basis || bezig} onclick={() => neutraal("vrijstelling")}
              >Via de vrijstelling</button
            >
            <button type="button" disabled={!basis || bezig} onclick={() => neutraal("tarieven")}
              >Via alle tarieven</button
            >
          </div>
          <p class="notitie" role="status">
            {neutraalMelding ||
              "Past de vrijstelling of alle tarieven aan tot de overheid per saldo niets wint of verliest."}
          </p>
        </div>

        <div class="groep">
          <h2 class="groepkop">Delen</h2>
          <div class="knoppenrij">
            <button type="button" onclick={kopieerLink} disabled={!toestand.w.length}
              >Kopieer link naar dit scenario</button
            >
            <button
              type="button"
              class="stil"
              onclick={() => (scenario = kloon(params))}
              disabled={!toestand.w.length}>Terug naar huidig</button
            >
          </div>
          <p class="notitie" role="status">{deelMelding}</p>
        </div>
      </div>
    </aside>
  </div>

  <section class="uitkomsten" aria-live="polite" aria-labelledby="titel-uitkomsten">
    <h2 id="titel-uitkomsten" class="visueel-verborgen">Uitkomsten</h2>
    {#if melding}<p class="waarschuwing">{melding}</p>{/if}
    {#if toestand.fout}
      <p class="waarschuwing">Deze instellingen kloppen niet: {toestand.fout.replace(/^scenario: /, "")}</p>
    {/if}
    {#if laadFout}
      <p class="waarschuwing">De populatie kon niet geladen worden: {laadFout}</p>
    {:else if !uitkomst}
      <p class="notitie">Bezig met laden van de modelhuishoudens…</p>
    {:else}
      <div class="samenvatting">
        <span
          >Overheid <strong class:achteruit={uitkomst.saldoMld < -0.05}>{miljard(uitkomst.saldoMld)}</strong
          ></span
        >
        <span>Achteruit <strong class="achteruit">{getal(achteruit)}%</strong></span>
        <span>Vooruit <strong class="vooruit">{getal(vooruit)}%</strong></span>
      </div>

      <p class="kernzin">{kernzin}</p>

      {#if leeg}
        <div class="kaart start">
          <h2>Begin bij een voorstel</h2>
          <p>
            Zodra je iets verandert, zie je hier wat het doet: voor de schatkist, per inkomensgroep, voor
            armoede en voor jouw huishouden. Kies een voorstel of verander een instelling.
          </p>
          <div class="presets">
            {#each presets.filter((pr) => pr.wijzigingen.length) as pr (pr.id)}
              <button type="button" onclick={() => kiesPreset(pr)} title={pr.omschrijving}>{pr.naam}</button>
            {/each}
          </div>
        </div>
      {:else}
        <div class="kerngetallen">
          <div class="kerngetal">
            <div class="l">Overheid per saldo</div>
            <div class="w" class:achteruit={uitkomst.saldoMld < -0.05}>{miljard(uitkomst.saldoMld)}</div>
            <div class="t">per jaar; plus = meer inkomsten of minder uitgaven</div>
          </div>
          <div class="kerngetal">
            <div class="l">Onder de armoedegrens</div>
            <div class="w">{procent(basis!.armoede.personen)} → {procent(uitkomst.armoede.personen)}</div>
            <div class="t">
              kinderen {procent(basis!.armoede.kinderen)} → {procent(uitkomst.armoede.kinderen)}
            </div>
          </div>
          <div class="kerngetal">
            <div class="l">Ongelijkheid (Gini)</div>
            <div class="w">{getal(basis!.gini, 3)} → {getal(uitkomst.gini, 3)}</div>
            <div class="t">0 = iedereen evenveel, 1 = één persoon alles</div>
            <div class="t">
              In de wereld: plek {giniPlek!.nu.plek} → {giniPlek!.scenario.plek} van {giniPlek!.nu.van} landen (1
              = gelijkst)
            </div>
          </div>
          <div class="kerngetal">
            <div class="l">Achteruit / gelijk / vooruit</div>
            <div class="w">
              <span class="achteruit">{getal(achteruit)}%</span> /
              <span class="gelijk">{getal(gelijk)}%</span> /
              <span class="vooruit">{getal(vooruit)}%</span>
            </div>
            <div class="t">
              van alle personen; gelijk is minder dan {getal(params.methodiek.winnaarsGrenzen[2]!)}% verschil
            </div>
          </div>
        </div>

        <JouwEffect {params} scenario={toestand.p} situatie={{ invoer, eigen }} />

        <div class="kaart">
          <div class="indeling" role="group" aria-label="Groepen">
            <span class="notitie">Bekijk per</span>
            <button
              type="button"
              aria-pressed={indelingId === "inkomen"}
              onclick={() => (indelingId = "inkomen")}>Inkomen</button
            >
            {#each INDELINGEN as ind (ind.id)}
              <button type="button" aria-pressed={indelingId === ind.id} onclick={() => (indelingId = ind.id)}
                >{ind.label}</button
              >
            {/each}
          </div>
          <div class="figuren-naast">
            <Figuur
              titel="Wie gaat erop vooruit of achteruit?"
              uitleg={indeling
                ? `Gemiddelde verandering van het besteedbaar inkomen per groep. ${indeling.uitleg}`
                : "Gemiddelde verandering van het besteedbaar inkomen per groep. De groepen zijn tien even grote delen van de bevolking, van laag naar hoog inkomen (gecorrigeerd voor de grootte van het huishouden)."}
            >
              {#snippet legenda()}
                <span><i class="legenda-blok" style="background: var(--gain)"></i>erop vooruit</span>
                <span><i class="legenda-blok" style="background: var(--loss)"></i>erop achteruit</span>
              {/snippet}
              {#snippet grafiek()}
                <StavenDivergent
                  rijen={groepRijen.map((r) => ({
                    label: r.label,
                    sub: r.sub,
                    waarde: r.e.relatief,
                    tekst: `${procentVerschil(r.e.relatief)} · ${euroVerschil(r.e.gemiddeld)}`,
                    tip: [
                      r.sub ? `${r.label} (${r.sub})` : r.label,
                      `${euroVerschil(r.e.gemiddeld)} per huishouden per jaar, ${euroVerschil(r.e.gemiddeld / 12)} per maand`,
                      `${procentVerschil(r.e.relatief)} van het besteedbaar inkomen`,
                      `${getal(r.e.aandelen[0]! + r.e.aandelen[1]!)}% van deze mensen gaat erop achteruit, ${getal(r.e.aandelen[3]! + r.e.aandelen[4]!)}% vooruit`,
                    ],
                  }))}
                  asLabel={(v) => procentVerschil(v, Math.abs(v) < 1 && v !== 0 ? 1 : 0)}
                  drempel={0.05}
                  labelBreedte={indeling ? 240 : 120}
                  subAltijd={!!indeling}
                  beschrijving={`Verandering van het besteedbaar inkomen per groep: ${indeling?.label.toLowerCase() ?? "inkomen"}`}
                />
              {/snippet}
              {#snippet tabel()}
                <table class="data">
                  <thead><tr><th>Groep</th><th>Per huishouden</th><th>In %</th></tr></thead>
                  <tbody>
                    {#each groepRijen as r (r.label)}
                      <tr
                        ><td
                          >{r.label}{#if r.sub}&nbsp;<span class="notitie">{r.sub}</span>{/if}</td
                        ><td class="num">{euroVerschil(r.e.gemiddeld)}</td><td class="num"
                          >{procentVerschil(r.e.relatief)}</td
                        ></tr
                      >
                    {/each}
                  </tbody>
                </table>
              {/snippet}
            </Figuur>
            <Figuur
              titel="Hoeveel mensen winnen en verliezen?"
              uitleg="Aandeel personen per groep naar de grootte van hun verandering."
            >
              {#snippet legenda()}
                {#each KLASSEN as k (k.naam)}<span
                    ><i class="legenda-blok" style="background: {k.kleur}"></i>{k.naam}</span
                  >{/each}
              {/snippet}
              {#snippet grafiek()}
                <Gestapeld
                  rijen={[
                    ...groepRijen.map((r) => ({ label: r.kort, aandelen: r.e.aandelen })),
                    { label: "Iedereen", aandelen: uitkomst.winnaars, vet: true },
                  ]}
                  labelBreedte={indeling ? 124 : 76}
                  beschrijving={`Aandeel winnaars en verliezers per groep: ${indeling?.label.toLowerCase() ?? "inkomen"}`}
                />
              {/snippet}
              {#snippet tabel()}
                <table class="data">
                  <thead
                    ><tr
                      ><th>Groep</th>{#each KLASSEN as k (k.naam)}<th>{k.naam}</th>{/each}</tr
                    ></thead
                  >
                  <tbody>
                    {#each groepRijen as r (r.label)}
                      <tr
                        ><td>{r.label}</td>{#each r.e.aandelen as a, j (j)}<td class="num">{getal(a)}%</td
                          >{/each}</tr
                      >
                    {/each}
                    <tr
                      ><td>Iedereen</td>{#each uitkomst.winnaars as a, j (j)}<td class="num">{getal(a)}%</td
                        >{/each}</tr
                    >
                  </tbody>
                </table>
              {/snippet}
            </Figuur>
          </div>
        </div>
      {/if}

      <div class="kaart">
        <div class="kop-met-keuze">
          <h2>Netto inkomen en marginale druk</h2>
          <label>
            <span class="visueel-verborgen">Huishouden</span>
            <select bind:value={curveId}>
              {#each voorbeelden.curves as c (c.id)}<option value={c.id}>{c.label}</option>{/each}
            </select>
          </label>
        </div>
        <div class="figuren-naast">
          <Figuur titel="Wat houdt dit huishouden over?" uitleg="Besteedbaar inkomen bij elk bruto inkomen.">
            {#snippet legenda()}
              <span
                ><i class="legenda-lijn" style="border-color: var(--zero); border-top-style: dashed"
                ></i>Huidig {params.jaar}</span
              >
              <span><i class="legenda-lijn" style="border-color: var(--accent)"></i>Scenario</span>
            {/snippet}
            {#snippet grafiek()}
              <Lijnen
                x={curve.x}
                reeksen={[
                  { naam: `Huidig ${params.jaar}`, waarden: curve.nu.besteedbaar, soort: "huidig" },
                  { naam: "Scenario", waarden: curve.sc.besteedbaar, soort: "scenario" },
                ]}
                beschrijving="Besteedbaar inkomen bij elk bruto inkomen, huidig en scenario"
              />
            {/snippet}
          </Figuur>
          <Figuur titel="Hoeveel gaat er af van een extra euro?" uitleg="Pieken laten de armoedeval zien.">
            {#snippet legenda()}
              <span
                ><i class="legenda-lijn" style="border-color: var(--zero); border-top-style: dashed"
                ></i>Huidig {params.jaar}</span
              >
              <span><i class="legenda-lijn" style="border-color: var(--accent)"></i>Scenario</span>
            {/snippet}
            {#snippet grafiek()}
              <Lijnen
                x={curve.x}
                reeksen={[
                  { naam: `Huidig ${params.jaar}`, waarden: curve.nu.marginaleDruk, soort: "huidig" },
                  { naam: "Scenario", waarden: curve.sc.marginaleDruk, soort: "scenario" },
                ]}
                yEenheid="procent"
                yMin={-20}
                yMax={120}
                beschrijving="Marginale druk bij elk bruto inkomen, huidig en scenario"
              />
            {/snippet}
          </Figuur>
        </div>
      </div>

      <WieBetaalt
        box1={uitkomst.belasting.box1}
        box3={uitkomst.belasting.box3}
        ontvangen={uitkomst.belasting.ontvangen}
        huishoudens={uitkomst.belasting.huishoudens}
        nu={leeg ? null : basis!.belasting}
      />

      {#if !leeg}
        <div class="kaart">
          <Figuur
            titel="Wat betekent het voor deze huishoudens?"
            uitleg={jij
              ? "Verandering van het besteedbaar inkomen per jaar, van meeste achteruit naar meeste vooruit. Jouw situatie heet Jij."
              : "Verandering van het besteedbaar inkomen per jaar, van meeste achteruit naar meeste vooruit. Vul je eigen situatie in om die hier te zien."}
          >
            {#snippet legenda()}
              <span><i class="legenda-blok" style="background: var(--gain)"></i>erop vooruit</span>
              <span><i class="legenda-blok" style="background: var(--loss)"></i>erop achteruit</span>
            {/snippet}
            {#snippet grafiek()}
              <StavenDivergent
                rijen={huishoudens.map((x) => ({
                  label: `${x.label} · ${euro(x.a.bruto)}`,
                  nadruk: x.jij,
                  sub: x.sub,
                  waarde: x.d,
                  tekst: euroVerschil(x.d),
                  tip: [
                    `${x.label}: ${x.sub}`,
                    `Belasting ${euro(x.a.belasting)} → ${euro(x.b.belasting)}`,
                    `Toeslagen ${euro(x.a.toeslagen)} → ${euro(x.b.toeslagen)}`,
                    `Besteedbaar ${euroVerschil(x.d)} per jaar (${euroVerschil(x.d / 12)} per maand)`,
                  ],
                }))}
                asLabel={(v) => euroVerschil(v)}
                drempel={50}
                labelBreedte={220}
                subAltijd
                beschrijving="Verandering van het besteedbaar inkomen per voorbeeldhuishouden"
              />
            {/snippet}
            {#snippet tabel()}
              <table class="data">
                <thead
                  ><tr
                    ><th>Huishouden</th><th>Bruto</th><th>Nu</th><th>Scenario</th><th>Per jaar</th><th
                      >Per maand</th
                    ></tr
                  ></thead
                >
                <tbody>
                  {#each huishoudens as x (x.label)}
                    <tr>
                      <td>{x.label} <span class="notitie">{x.sub}</span></td>
                      <td class="num">{euro(x.a.bruto)}</td>
                      <td class="num">{euro(x.a.besteedbaar)}</td>
                      <td class="num">{euro(x.b.besteedbaar)}</td>
                      <td class="num">{euroVerschil(x.d)}</td>
                      <td class="num">{euroVerschil(x.d / 12)}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            {/snippet}
          </Figuur>
        </div>

        <div class="kaart">
          <h2>Wat betekent het voor de overheid?</h2>
          <p class="notitie">
            Effect per jaar in miljarden euro; plus = meer inkomsten of minder uitgaven. Toeslagen zijn
            geschaald naar de raming van Dienst Toeslagen.
          </p>
          <div class="tabel-wrap">
            <table class="data posten">
              <thead><tr><th>Post</th><th>Effect</th></tr></thead>
              <tbody>
                {#each POSTEN as post (post.id)}
                  {@const v = uitkomst.posten[post.id]}
                  <tr>
                    <td
                      >{post.label}{#if postInfo[post.id]}<Info
                          tekst={postInfo[post.id]!}
                          label="Uitleg bij {post.label}"
                        />{/if}</td
                    >
                    <td class="num" class:vooruit={v > 0.05} class:achteruit={v < -0.05}
                      >{Math.abs(v) < 0.05 ? "–" : miljard(v)}</td
                    >
                  </tr>
                {/each}
                <tr
                  ><td><strong>Totaal</strong></td><td class="num"
                    ><strong>{miljard(uitkomst.saldoMld)}</strong></td
                  ></tr
                >
              </tbody>
            </table>
          </div>
          <p class="notitie">
            Statische doorrekening op {getal(basis!.aantal)} modelhuishoudens die samen Nederland in {params.jaar}
            nabootsen.
            <a href={pad("methodiek")}>Hoe werkt het model en wat zit er niet in?</a>
          </p>
        </div>
      {/if}
    {/if}
  </section>
</div>

<style>
  .lab {
    display: grid;
    grid-template-columns: minmax(0, 360px) minmax(0, 1fr);
    gap: 20px;
    align-items: start;
  }
  /* Links: je situatie en de instellingen, samen in beeld bij het scrollen. */
  .links {
    position: sticky;
    top: 12px;
    max-height: calc(100vh - 24px);
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .instellingen {
    padding: 14px;
  }
  .paneel-knop {
    display: none;
    width: 100%;
    font-weight: 600;
  }
  @media (max-width: 900px) {
    .lab {
      grid-template-columns: minmax(0, 1fr);
    }
    .links {
      position: static;
      max-height: none;
    }
    .paneel-knop {
      display: block;
    }
    .paneel-inhoud:not(.open) {
      display: none;
    }
  }
  .groep {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px 0;
    border-bottom: 1px solid var(--line);
  }
  .groepkop {
    font-family: var(--f-body);
    font-size: 12px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--muted);
    margin: 0;
  }
  h2 {
    font-size: 18px;
    margin: 0 0 6px;
  }
  .start p {
    margin: 0 0 12px;
  }
  .presets,
  .knoppenrij {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .presets button,
  .knoppenrij button {
    font-size: 13px;
    padding: 5px 10px;
  }
  .schuif {
    display: grid;
    grid-template-columns: 1fr 82px;
    gap: 2px 8px;
    align-items: center;
  }
  .schuif-kop {
    grid-column: 1 / -1;
    display: flex;
    align-items: baseline;
  }
  .schuif label {
    flex: 1;
    display: flex;
    justify-content: space-between;
    gap: 8px;
    font-size: 14px;
  }
  .schuif input[type="number"] {
    width: 100%;
    font-size: 13px;
    min-height: 32px;
    padding: 4px 6px;
  }
  .huidig {
    font-family: var(--f-num);
    font-size: 12px;
    color: var(--muted);
    white-space: nowrap;
  }
  .knop-uitleg {
    margin: -4px 0 4px;
  }
  /* Lange namen van posten mogen afbreken, zodat het effect op een telefoon in beeld blijft. */
  .posten td:first-child {
    white-space: normal;
  }
  .schakelaar-rij {
    display: flex;
    align-items: baseline;
  }
  .schakelaar {
    display: flex;
    gap: 8px;
    align-items: flex-start;
  }
  .schijven {
    border-collapse: collapse;
    width: 100%;
  }
  .schijven th {
    font-size: 11px;
    text-align: left;
    color: var(--muted);
    font-weight: 600;
  }
  .schijven td {
    padding: 2px 4px 2px 0;
  }
  .schijven input {
    width: 100%;
    font-size: 13px;
    min-height: 32px;
    padding: 4px 6px;
  }
  .gevorderd {
    padding: 12px 0;
    border-bottom: 1px solid var(--line);
  }
  .gevorderd > summary {
    cursor: pointer;
    font-weight: 600;
    font-size: 14px;
  }
  .uitkomsten {
    /* Ruimte vasthouden tot de uitkomsten er zijn, zodat de pagina niet verspringt. */
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
  }
  .samenvatting {
    display: none;
  }
  @media (max-width: 900px) {
    .samenvatting {
      display: flex;
      position: sticky;
      top: 0;
      z-index: 4;
      gap: 14px;
      flex-wrap: wrap;
      justify-content: space-between;
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: var(--radius);
      box-shadow: var(--schaduw);
      padding: 8px 12px;
      font-size: 13px;
    }
    .samenvatting strong {
      font-family: var(--f-num);
    }
  }
  .kernzin {
    font-family: var(--f-display);
    font-size: 23px;
    line-height: 1.35;
    margin: 0;
    max-width: 70ch;
  }
  .indeling {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-bottom: 14px;
  }
  .indeling button {
    font-size: 13px;
    padding: 5px 10px;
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
  .tabel-wrap {
    overflow-x: auto;
  }
</style>
