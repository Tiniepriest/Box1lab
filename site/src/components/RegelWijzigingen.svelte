<script lang="ts">
  import type { RegelWijzigingen } from "../lib/regelwijzigingen.ts";

  /*
   * De belangrijkste regels van dit jaar en volgend jaar naast elkaar (fase 41): wat verandert er, los van jouw
   * situatie? Wat het voor jou betekent, staat in de vergelijking erboven.
   */
  // `terug`: het nieuwe jaar is al begonnen (D-125), dus "veranderde".
  let { wijzigingen, terug = false }: { wijzigingen: RegelWijzigingen; terug?: boolean } = $props();
  const { jaarNu, jaarStraks, groepen } = $derived(wijzigingen);
  const geraamd = $derived(groepen.some((g) => g.rijen.some((r) => r.geraamd)));
  // Pijl: welk jaar hoger is. Kleur: gunstig (groen) of ongunstig (rood) voor je inkomen, zoals overal (D-110).
  const PIJL = { 1: "▲", [-1]: "▼", 0: "" } as const;
  const KLASSE = { 1: "vooruit", [-1]: "achteruit", 0: "gelijk" } as const;
  const UITLEG = { 1: "gunstig voor je inkomen", [-1]: "ongunstig voor je inkomen", 0: "gelijk" } as const;
</script>

<section class="kaart regelwijzigingen" aria-labelledby="titel-regels">
  <h2 id="titel-regels">
    Wat {terug ? "veranderde" : "verandert"} er in de regels van {jaarNu} naar {jaarStraks}?
  </h2>
  <p class="notitie">Voor iedereen hetzelfde. Wat het voor jou betekent, staat hierboven.</p>
  <p class="legenda notitie">
    <span><span class="pijl">▲</span> hoger in {jaarStraks}</span>
    <span><span class="pijl">▼</span> lager</span>
    <span><i class="legenda-blok" style="background: var(--gain)"></i>gunstig voor je inkomen</span>
    <span><i class="legenda-blok" style="background: var(--loss)"></i>ongunstig</span>
  </p>
  <div class="tabel-wrap">
    <table class="data">
      <thead>
        <tr><th></th><th>{jaarNu}</th><th>{jaarStraks}</th><th class="verschil">Verschil</th></tr>
      </thead>
      {#each groepen as g (g.titel)}
        <tbody>
          <tr class="groep"><th colspan="4" scope="colgroup">{g.titel}</th></tr>
          {#each g.rijen as r (r.label)}
            <tr class:onveranderd={r.richting === 0}>
              <td class="label"
                >{r.label}{#if r.geraamd}<span class="ster" title="Deels geraamd">*</span>{/if}</td
              >
              <td class="num">{r.nu}</td>
              <td class="num">
                <span class="straks {KLASSE[r.effect]}" title={UITLEG[r.effect]}
                  >{#if r.richting !== 0}<span class="pijl" aria-hidden="true">{PIJL[r.richting]}</span
                    >{/if}{r.straks}</span
                >{#if r.effect !== 0}<span class="visueel-verborgen">({UITLEG[r.effect]})</span>{/if}
              </td>
              <td class="num verschil {KLASSE[r.effect]}">{r.verschil}</td>
            </tr>
          {/each}
        </tbody>
      {/each}
    </table>
  </div>
  {#if geraamd}
    <p class="notitie">
      * In dit deel van de regels is nog iets geraamd met de gewone jaarlijkse verhoging; de officiële
      bedragen volgen.
    </p>
  {/if}
  <p class="notitie">
    Bedragen per jaar, tenzij er iets anders staat. Ook de bedragen tussen de schijfgrenzen en de afbouw van
    de kortingen veranderen; die rekenen we mee in de vergelijking hierboven.
  </p>
</section>

<style>
  h2 {
    font-size: 18px;
    margin: 0 0 4px;
  }
  .tabel-wrap {
    overflow-x: auto;
    margin: 8px 0;
  }
  table {
    width: 100%;
  }
  td.label {
    white-space: normal;
  }
  .groep th {
    text-align: left;
    white-space: normal;
    font-family: var(--f-body);
    font-weight: 600;
    padding-top: 14px;
  }
  .onveranderd td.num {
    color: var(--muted);
  }
  .legenda {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    margin-top: 6px;
  }
  .pijl {
    font-size: 0.75em;
    margin-right: 4px;
  }
  /* De waarde van volgend jaar als een getint label: in één oogopslag welke kant het op gaat. */
  .straks {
    display: inline-block;
    padding: 1px 7px;
    border-radius: 4px;
  }
  .straks.vooruit {
    background: color-mix(in srgb, var(--gain) 14%, transparent);
  }
  .straks.achteruit {
    background: color-mix(in srgb, var(--loss) 14%, transparent);
  }
  .verschil.vooruit,
  .verschil.achteruit {
    font-weight: 600;
  }
  .verschil {
    white-space: nowrap;
  }
  /* Op een telefoon past de verschilkolom niet; 2026 en 2027 staan al naast elkaar. */
  @media (max-width: 520px) {
    .verschil {
      display: none;
    }
    .regelwijzigingen {
      padding-left: 14px;
      padding-right: 14px;
    }
    table.data th,
    table.data td {
      padding-left: 4px;
      padding-right: 4px;
    }
    table.data td {
      font-size: 14px;
    }
    .straks {
      padding: 1px 4px;
    }
    .pijl {
      margin-right: 2px;
    }
  }
  .ster {
    color: var(--muted);
    margin-left: 2px;
  }
  .notitie {
    margin: 0;
  }
</style>
