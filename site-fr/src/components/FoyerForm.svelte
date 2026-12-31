<script lang="ts">
  import { BRUT_MAXIMUM, type Foyer } from "@box1lab/engine-fr";
  import { textes, type Langue } from "../lib/langue.ts";

  let {
    foyer = $bindable(),
    surAppareil = $bindable(false),
    langue,
    exemple = false,
    oneffacer,
  }: {
    foyer: Foyer;
    surAppareil?: boolean;
    langue: Langue;
    exemple?: boolean;
    oneffacer: () => void;
  } = $props();

  const t = $derived(textes(langue).form);
  const isole = $derived(foyer.adultes.length === 1 && foyer.enfants.length > 0);
  const uid = $props.id();

  const beperk = (v: number, min: number, max: number) =>
    Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;
  const getal = (e: Event) => (e.currentTarget as HTMLInputElement).valueAsNumber;

  function couple(ja: boolean) {
    if (ja && foyer.adultes.length === 1)
      foyer.adultes.push({ ...foyer.adultes[0]!, brut: 0, situation: "sans", complementaire: 0, per: 0 });
    if (!ja) foyer.adultes = [foyer.adultes[0]!];
    if (ja) foyer.soutienFamilial = false;
  }
</script>

<section class="kaart" aria-labelledby="{uid}-titre">
  <h2 id="{uid}-titre">{t.titre}</h2>
  {#if exemple}<p class="notitie">{t.exemple}</p>{/if}

  <fieldset>
    <legend>{t.foyer}</legend>
    <div class="keuze">
      <button type="button" aria-pressed={foyer.adultes.length === 1} onclick={() => couple(false)}>
        {t.seul}
      </button>
      <button type="button" aria-pressed={foyer.adultes.length === 2} onclick={() => couple(true)}>
        {t.couple}
      </button>
    </div>
    {#if foyer.adultes.length === 1}<p class="notitie">{t.union_libre}</p>{/if}
  </fieldset>

  {#each foyer.adultes as a, i (i)}
    <fieldset>
      <legend>{i === 0 ? t.vous : t.conjoint}</legend>
      <div class="rij">
        <label>
          {t.statut}
          <select bind:value={a.situation} onchange={() => a.situation === "sans" && (a.brut = 0)}>
            <option value="salarie">{t.salarie}</option>
            <option value="retraite">{t.retraite}</option>
            <option value="sans">{t.sans}</option>
          </select>
        </label>
        <label class="smal">
          {t.age}
          <input
            type="number"
            inputmode="numeric"
            min="18"
            max="110"
            value={a.age}
            onchange={(e) => (a.age = Math.round(beperk(getal(e), 18, 110)))}
          />
        </label>
      </div>
      {#if a.situation !== "sans"}
        <label>
          {a.situation === "retraite" ? t.pension : t.salaire}
          <span class="euro">
            <input
              type="number"
              inputmode="decimal"
              min="0"
              max={Math.floor(BRUT_MAXIMUM / 12)}
              step="50"
              value={Math.round(a.brut / 12)}
              oninput={(e) => (a.brut = beperk(getal(e) * 12, 0, BRUT_MAXIMUM))}
            /> €
          </span>
        </label>
      {/if}
      {#if a.situation === "retraite"}
        <label>
          {t.complementaire}
          <span class="euro">
            <input
              type="number"
              inputmode="decimal"
              min="0"
              step="50"
              value={Math.round(a.complementaire / 12)}
              oninput={(e) => (a.complementaire = beperk(getal(e) * 12, 0, BRUT_MAXIMUM))}
            /> €
          </span>
        </label>
      {:else if a.situation === "salarie"}
        <label class="vink"><input type="checkbox" bind:checked={a.cadre} /> {t.cadre}</label>
      {/if}
    </fieldset>
  {/each}
  {#if foyer.adultes.some((a) => a.situation === "salarie")}<p class="notitie">{t.treizieme}</p>{/if}

  <fieldset>
    <legend>{t.enfants}</legend>
    {#if foyer.enfants.length}
      <ul class="kinderen">
        {#each foyer.enfants as e, i (i)}
          <li>
            <label class="smal">
              {t.enfant}
              {i + 1}
              <input
                type="number"
                inputmode="numeric"
                min="0"
                max="19"
                value={e}
                onchange={(x) => (foyer.enfants[i] = Math.round(beperk(getal(x), 0, 19)))}
              />
            </label>
            <button
              type="button"
              class="stil"
              aria-label="{t.retirer} {i + 1}"
              onclick={() => foyer.enfants.splice(i, 1)}
            >
              ✕
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    {#if foyer.enfants.length < 8}
      <button type="button" onclick={() => foyer.enfants.push(8)}>+ {t.ajouter}</button>
    {/if}
    {#if isole}
      <label class="vink"><input type="checkbox" bind:checked={foyer.soutienFamilial} /> {t.asf}</label>
    {/if}
  </fieldset>

  <label class="vink"><input type="checkbox" bind:checked={foyer.logementSansCharge} /> {t.logement}</label>

  <div class="voet">
    <p class="notitie">{t.prive}</p>
    <label class="vink"><input type="checkbox" bind:checked={surAppareil} /> {t.retenir}</label>
    <button type="button" class="stil" onclick={oneffacer}>{t.effacer}</button>
  </div>
</section>

<style>
  h2 {
    margin: 0 0 8px;
    font-size: 20px;
  }
  fieldset {
    border: 0;
    margin: 0 0 16px;
    padding: 0;
    display: grid;
    gap: 10px;
  }
  legend {
    font-weight: 600;
    font-size: 15px;
    margin-bottom: 6px;
    padding: 0;
  }
  label {
    display: grid;
    gap: 4px;
  }
  .rij {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 84px;
    gap: 10px;
  }
  .smal input {
    width: 84px;
  }
  .keuze {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .euro {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .euro input {
    width: 100%;
  }
  select,
  input {
    min-width: 0;
  }
  .vink {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    margin-top: 4px;
  }
  .vink input {
    margin-top: 3px;
    flex: none;
  }
  .kinderen {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .kinderen li {
    display: flex;
    align-items: end;
    gap: 2px;
  }
  .notitie {
    margin: 0 0 12px;
  }
  .voet {
    border-top: 1px solid var(--line);
    margin-top: 16px;
    padding-top: 12px;
    display: grid;
    gap: 8px;
    justify-items: start;
  }
  .voet .notitie {
    margin: 0;
  }
</style>
