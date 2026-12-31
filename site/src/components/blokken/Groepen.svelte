<script lang="ts">
  import { indelingen, type DecielEffect, type Parameters } from "@box1lab/engine";
  import { euroVerschil, getal, procentVerschil } from "../../lib/format.ts";
  import type { UitkomstSamenvatting } from "../../lib/samenvatting.ts";
  import Figuur from "../grafieken/Figuur.svelte";
  import Gestapeld, { KLASSEN } from "../grafieken/Gestapeld.svelte";
  import StavenDivergent from "../grafieken/StavenDivergent.svelte";

  /*
   * "Wie gaat erop vooruit of achteruit?" en "Hoeveel mensen winnen en verliezen?", per inkomensgroep of per brede
   * groep (D-094). Eén kolom in het Scenariolab; twee kolommen naast elkaar bij de verkiezingen (fase 52), met
   * dezelfde schaal en een tabel met het verschil.
   */
  let {
    params,
    kolommen,
  }: {
    params: Parameters;
    kolommen: { naam: string; uitkomst: UitkomstSamenvatting }[];
  } = $props();

  const INDELINGEN = $derived(indelingen(params));
  let indelingId = $state("inkomen");
  const indeling = $derived(INDELINGEN.find((x) => x.id === indelingId) ?? null);
  const twee = $derived(kolommen.length > 1);

  interface Rij {
    label: string;
    kort: string;
    sub?: string;
    e: DecielEffect;
  }
  function rijenVoor(u: UitkomstSamenvatting): Rij[] {
    if (!indeling)
      return u.decielen.map((e, i) => ({
        label: `Groep ${i + 1}`,
        kort: `Groep ${i + 1}`,
        sub: i === 0 ? "laagste inkomens" : i === 9 ? "hoogste inkomens" : undefined,
        e,
      }));
    const effecten = u.groepen[INDELINGEN.indexOf(indeling)]!;
    return indeling.groepen.map((g, i) => ({
      ...g,
      sub: `${getal(effecten[i]!.omvang, 0)}% van de mensen`,
      e: effecten[i]!,
    }));
  }
  // Lege groepen vallen weg. Alle kolommen rekenen op dezelfde bevolking, dus dezelfde groepen zijn leeg.
  const perKolom = $derived.by(() => {
    const alle = kolommen.map((k) => rijenVoor(k.uitkomst));
    const houd = alle[0]!.map((r) => r.e.omvang > 0);
    return alle.map((rijen) => rijen.filter((_, i) => houd[i]));
  });
  const grootste = $derived(Math.max(0, ...perKolom.flat().map((r) => Math.abs(r.e.relatief))));
  const uitleg = $derived(
    indeling
      ? `Gemiddelde verandering van het besteedbaar inkomen per groep. ${indeling.uitleg}`
      : "Gemiddelde verandering van het besteedbaar inkomen per groep. De groepen zijn tien even grote delen van de bevolking, van laag naar hoog inkomen (gecorrigeerd voor de grootte van het huishouden).",
  );
  const soort = $derived(indeling?.label.toLowerCase() ?? "inkomen");
</script>

{#snippet staven(rijen: Rij[], naam: string)}
  <StavenDivergent
    rijen={rijen.map((r) => ({
      label: r.label,
      sub: r.sub,
      waarde: r.e.relatief,
      tekst: `${procentVerschil(r.e.relatief)} · ${euroVerschil(r.e.gemiddeld)}`,
      tip: [
        r.sub ? `${r.label} (${r.sub})` : r.label,
        ...(twee ? [naam] : []),
        `${euroVerschil(r.e.gemiddeld)} per huishouden per jaar, ${euroVerschil(r.e.gemiddeld / 12)} per maand`,
        `${procentVerschil(r.e.relatief)} van het besteedbaar inkomen`,
        `${getal(r.e.aandelen[0]! + r.e.aandelen[1]!)}% van deze mensen gaat erop achteruit, ${getal(r.e.aandelen[3]! + r.e.aandelen[4]!)}% vooruit`,
      ],
    }))}
    asLabel={(v) => procentVerschil(v, Math.abs(v) < 1 && v !== 0 ? 1 : 0)}
    drempel={0.05}
    labelBreedte={indeling ? 240 : 120}
    subAltijd={!!indeling}
    maxWaarde={twee ? grootste : 0}
    beschrijving={`Verandering van het besteedbaar inkomen per groep: ${soort}${twee ? `, ${naam}` : ""}`}
  />
{/snippet}

{#snippet effectTabel(rijen: Rij[])}
  <table class="data">
    <thead><tr><th>Groep</th><th>Per huishouden</th><th>In %</th></tr></thead>
    <tbody>
      {#each rijen as r (r.label)}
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

{#snippet gestapeld(rijen: Rij[], u: UitkomstSamenvatting, naam: string)}
  <Gestapeld
    rijen={[
      ...rijen.map((r) => ({ label: r.kort, aandelen: r.e.aandelen })),
      { label: "Iedereen", aandelen: u.winnaars, vet: true },
    ]}
    labelBreedte={indeling ? 124 : 76}
    beschrijving={`Aandeel winnaars en verliezers per groep: ${soort}${twee ? `, ${naam}` : ""}`}
  />
{/snippet}

{#snippet aandelenTabel(rijen: Rij[], u: UitkomstSamenvatting)}
  <table class="data">
    <thead
      ><tr
        ><th>Groep</th>{#each KLASSEN as k (k.naam)}<th>{k.naam}</th>{/each}</tr
      ></thead
    >
    <tbody>
      {#each rijen as r (r.label)}
        <tr
          ><td>{r.label}</td>{#each r.e.aandelen as a, j (j)}<td class="num">{getal(a)}%</td>{/each}</tr
        >
      {/each}
      <tr
        ><td>Iedereen</td>{#each u.winnaars as a, j (j)}<td class="num">{getal(a)}%</td>{/each}</tr
      >
    </tbody>
  </table>
{/snippet}

{#snippet legendaStaven()}
  <span><i class="legenda-blok" style="background: var(--gain)"></i>erop vooruit</span>
  <span><i class="legenda-blok" style="background: var(--loss)"></i>erop achteruit</span>
{/snippet}

{#snippet legendaKlassen()}
  {#each KLASSEN as k (k.naam)}<span><i class="legenda-blok" style="background: {k.kleur}"></i>{k.naam}</span
    >{/each}
{/snippet}

<div class="indeling" role="group" aria-label="Groepen">
  <span class="notitie">Bekijk per</span>
  <button type="button" aria-pressed={indelingId === "inkomen"} onclick={() => (indelingId = "inkomen")}
    >Inkomen</button
  >
  {#each INDELINGEN as ind (ind.id)}
    <button type="button" aria-pressed={indelingId === ind.id} onclick={() => (indelingId = ind.id)}
      >{ind.label}</button
    >
  {/each}
</div>

{#if !twee}
  {@const k = kolommen[0]!}
  {@const rijen = perKolom[0]!}
  <div class="figuren-naast">
    <Figuur titel="Wie gaat erop vooruit of achteruit?" {uitleg} legenda={legendaStaven}>
      {#snippet grafiek()}{@render staven(rijen, k.naam)}{/snippet}
      {#snippet tabel()}{@render effectTabel(rijen)}{/snippet}
    </Figuur>
    <Figuur
      titel="Hoeveel mensen winnen en verliezen?"
      uitleg="Aandeel personen per groep naar de grootte van hun verandering."
      legenda={legendaKlassen}
    >
      {#snippet grafiek()}{@render gestapeld(rijen, k.uitkomst, k.naam)}{/snippet}
      {#snippet tabel()}{@render aandelenTabel(rijen, k.uitkomst)}{/snippet}
    </Figuur>
  </div>
{:else}
  <h3 class="vraag">Wie gaat erop vooruit of achteruit?</h3>
  <p class="notitie">{uitleg}</p>
  <div class="figuren-naast">
    {#each kolommen as k, i (i)}
      <Figuur titel={k.naam} legenda={legendaStaven}>
        {#snippet grafiek()}{@render staven(perKolom[i]!, k.naam)}{/snippet}
      </Figuur>
    {/each}
  </div>
  <details class="naast-tabel">
    <summary>Toon als tabel, met het verschil</summary>
    <div class="tabel-wrap">
      <table class="data">
        <thead
          ><tr
            ><th>Groep</th>{#each kolommen as k, i (i)}<th>{k.naam}</th>{/each}<th>Verschil</th></tr
          ></thead
        >
        <tbody>
          {#each perKolom[0]! as r, j (r.label)}
            {@const b = perKolom[1]![j]!}
            <tr>
              <td
                >{r.label}{#if r.sub}&nbsp;<span class="notitie">{r.sub}</span>{/if}</td
              >
              <td class="num">{procentVerschil(r.e.relatief)} · {euroVerschil(r.e.gemiddeld)}</td>
              <td class="num">{procentVerschil(b.e.relatief)} · {euroVerschil(b.e.gemiddeld)}</td>
              <td class="num">{euroVerschil(b.e.gemiddeld - r.e.gemiddeld)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <p class="notitie">
      Verschil: {kolommen[1]!.naam} min {kolommen[0]!.naam}, per huishouden per jaar.
    </p>
  </details>

  <h3 class="vraag">Hoeveel mensen winnen en verliezen?</h3>
  <p class="notitie">Aandeel personen per groep naar de grootte van hun verandering.</p>
  <div class="figuren-naast">
    {#each kolommen as k, i (i)}
      <Figuur titel={k.naam} legenda={legendaKlassen}>
        {#snippet grafiek()}{@render gestapeld(perKolom[i]!, k.uitkomst, k.naam)}{/snippet}
        {#snippet tabel()}{@render aandelenTabel(perKolom[i]!, k.uitkomst)}{/snippet}
      </Figuur>
    {/each}
  </div>
{/if}

<style>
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
  .vraag {
    font-family: var(--f-body);
    font-size: 16px;
    margin: 6px 0 2px;
  }
  .vraag + .notitie {
    margin: 0 0 10px;
  }
  .naast-tabel {
    margin: 6px 0 18px;
  }
  .naast-tabel summary {
    cursor: pointer;
    font-size: 13px;
  }
  /* position: relative houdt ook verborgen tekst binnen het schuifvak, zodat de pagina niet te breed wordt. */
  .tabel-wrap {
    overflow-x: auto;
    position: relative;
  }
</style>
