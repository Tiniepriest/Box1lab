<script lang="ts">
  import { simulerPer, calculer, type Parametres } from "@box1lab/engine-fr";
  import { euro, pourcent } from "../lib/format.ts";
  import { maakFoyer } from "../lib/foyer.svelte.ts";
  import { textes, type Langue } from "../lib/langue.ts";
  import FoyerForm from "./FoyerForm.svelte";

  type Defaut = {
    versement: number;
    annees: number;
    rendement: number;
    taux_sortie: number;
    taux_gains: number;
  };
  let { params, defaut, langue }: { params: Parametres; defaut: Defaut; langue: Langue } = $props();
  const t = $derived(textes(langue).per);
  const s = maakFoyer();

  // svelte-ignore state_referenced_locally
  let versement = $state(defaut.versement);
  // svelte-ignore state_referenced_locally
  let annees = $state(defaut.annees);
  // svelte-ignore state_referenced_locally
  let rendement = $state(defaut.rendement * 100);
  // svelte-ignore state_referenced_locally
  let sortie = $state(defaut.taux_sortie);

  const ok = (x: unknown, max: number) => Math.min(max, Math.max(0, Number(x) || 0));
  const r = $derived(
    simulerPer(s.foyer, params, {
      versement: ok(versement, 100000),
      annees: Math.round(ok(annees, 50)),
      rendement: ok(rendement, 15) / 100,
      tauxSortie: sortie,
      tauxGains: defaut.taux_gains,
    }),
  );
  const tranche = $derived(calculer(s.foyer, params).impot.tranche);
  const oud = $derived(s.foyer.adultes[0]!.age >= params.per.age_limite);
</script>

<div class="met-situatie">
  <FoyerForm
    bind:foyer={s.foyer}
    bind:surAppareil={s.surAppareil}
    {langue}
    exemple={s.exemple}
    oneffacer={() => s.effacer()}
  />
  <div class="uitkomst">
    <section class="kaart">
      <label class="inleg">
        {t.versement}
        <span>
          <input type="range" min="0" max="20000" step="100" bind:value={versement} />
          <input
            type="number"
            min="0"
            max="100000"
            step="100"
            bind:value={versement}
            aria-label={t.versement}
          /> €
        </span>
      </label>
      <div class="kerngetallen" aria-live="polite">
        <div class="kerngetal">
          <div class="l">{t.economie}</div>
          <div class="w" class:vooruit={r.economie > 0}>{euro(r.economie, langue)}</div>
        </div>
        <div class="kerngetal">
          <div class="l">{t.effort}</div>
          <div class="w">{euro(r.effortReel, langue)}</div>
        </div>
        <div class="kerngetal">
          <div class="l">{t.taux}</div>
          <div class="w">{euro(r.tauxEffectif * 100, langue)}</div>
        </div>
        <div class="kerngetal">
          <div class="l">{t.plafond}</div>
          <div class="w">{euro(r.plafond, langue)}</div>
          <div class="t">{t.plafond_texte}</div>
        </div>
      </div>
      {#if oud}
        <p class="waarschuwing">{t.retraite70}</p>
      {:else if r.economie < 1 && versement > 0}
        <p class="waarschuwing">{t.zero}</p>
      {:else if r.deduit < versement - 1}
        <p class="waarschuwing">{t.depasse}</p>
      {:else if r.tauxEffectif > tranche + 0.005}
        <p class="notitie">
          {t.tranche_ecart
            .replace("{tranche}", pourcent(tranche, langue))
            .replace("{reel}", pourcent(r.tauxEffectif, langue))}
        </p>
      {/if}
    </section>

    <section class="kaart">
      <h2>{t.plus_tard}</h2>
      <div class="velden">
        <label>{t.annees} <input type="number" min="1" max="50" bind:value={annees} /></label>
        <label>
          {t.rendement}
          <span><input type="number" min="0" max="15" step="0.5" bind:value={rendement} /> %</span>
        </label>
        <label>
          {t.sortie}
          <select bind:value={sortie}>
            {#each params.impot.bareme as b (b.seuil)}
              <option value={b.taux}>{pourcent(b.taux, langue)}</option>
            {/each}
          </select>
        </label>
      </div>
      <table class="data">
        <tbody>
          <tr><td>{t.capital}</td><td class="num">{euro(r.capitalBrut, langue)}</td></tr>
          <tr><td>{t.impot_sortie}</td><td class="num">{euro(-r.impotSortie, langue)}</td></tr>
        </tbody>
      </table>
      <div class="vergelijk">
        <div>
          <span>{t.net}</span>
          <strong class="num">{euro(r.capitalNet, langue)}</strong>
        </div>
        <div>
          <span>{t.sans}</span>
          <strong class="num">{euro(r.sansPer, langue)}</strong>
        </div>
      </div>
      {#if !oud && r.anneesDeduites < annees}
        <p class="waarschuwing">{t.apres70.replace("{annees}", String(r.anneesDeduites))}</p>
      {/if}
      <p class="notitie">{t.comparaison}</p>
    </section>

    <section class="kaart">
      <h2>{t.bloque_titre}</h2>
      <ul>
        {#each t.bloque as b (b)}<li>{b}</li>{/each}
      </ul>
      <p class="notitie">{t.neutre}</p>
    </section>
  </div>
</div>

<style>
  table.data td:first-child {
    white-space: normal;
  }
  .uitkomst {
    display: grid;
    gap: 16px;
    min-width: 0;
  }
  h2 {
    margin: 0 0 12px;
    font-size: 20px;
  }
  .inleg {
    display: grid;
    gap: 6px;
    margin-bottom: 16px;
    font-weight: 600;
  }
  .inleg span {
    display: flex;
    align-items: center;
    gap: 10px;
    font-weight: 400;
  }
  .inleg input[type="range"] {
    flex: 1;
    min-width: 0;
  }
  .inleg input[type="number"] {
    width: 100px;
  }
  .waarschuwing,
  .notitie {
    margin: 14px 0 0;
  }
  .velden {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 12px;
    margin-bottom: 14px;
    align-items: end;
  }
  .velden label {
    display: grid;
    gap: 4px;
  }
  .velden input {
    width: 90px;
  }
  .vergelijk {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-top: 14px;
  }
  .vergelijk div {
    background: var(--soft);
    border-radius: var(--radius);
    padding: 12px 14px;
    display: grid;
    gap: 2px;
    font-size: 14px;
  }
  .vergelijk strong {
    font-size: 24px;
  }
  ul {
    margin: 0;
    padding-left: 20px;
  }
  li + li {
    margin-top: 6px;
  }
</style>
