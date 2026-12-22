<script lang="ts">
  import type { RegelWijzigingen } from "../lib/regelwijzigingen.ts";

  /*
   * De belangrijkste regels van dit jaar en volgend jaar naast elkaar (fase 41): wat verandert er, los van jouw
   * situatie? Wat het voor jou betekent, staat in de vergelijking erboven.
   */
  let { wijzigingen }: { wijzigingen: RegelWijzigingen } = $props();
  const { jaarNu, jaarStraks, groepen } = $derived(wijzigingen);
  const geraamd = $derived(groepen.some((g) => g.rijen.some((r) => r.geraamd)));
</script>

<section class="kaart regelwijzigingen" aria-labelledby="titel-regels">
  <h2 id="titel-regels">Wat verandert er in de regels van {jaarNu} naar {jaarStraks}?</h2>
  <p class="notitie">Voor iedereen hetzelfde. Wat het voor jou betekent, staat hierboven.</p>
  <div class="tabel-wrap">
    <table class="data">
      <thead>
        <tr><th></th><th>{jaarNu}</th><th>{jaarStraks}</th><th class="verschil">Verschil</th></tr>
      </thead>
      {#each groepen as g (g.titel)}
        <tbody>
          <tr class="groep"><th colspan="4" scope="colgroup">{g.titel}</th></tr>
          {#each g.rijen as r (r.label)}
            <tr class:gelijk={r.richting === 0}>
              <td class="label"
                >{r.label}{#if r.geraamd}<span class="ster" title="Deels geraamd">*</span>{/if}</td
              >
              <td class="num">{r.nu}</td>
              <td class="num">{r.straks}</td>
              <td class="num verschil">{r.verschil}</td>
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
    font-family: var(--f-body);
    font-weight: 600;
    padding-top: 14px;
  }
  .gelijk td.num {
    color: var(--muted);
  }
  .verschil {
    white-space: nowrap;
  }
  /* Op een telefoon past de verschilkolom niet; 2026 en 2027 staan al naast elkaar. */
  @media (max-width: 520px) {
    .verschil {
      display: none;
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
