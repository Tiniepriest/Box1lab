<script lang="ts">
  import { appliquer, calculer, type Parametres } from "@box1lab/engine-fr";
  import { leesParameter } from "@box1lab/kern";
  import type { Bouton, Exemple } from "../lib/data.ts";
  import { euro, euroSigne, nombre, pourcent } from "../lib/format.ts";
  import { maakFoyer } from "../lib/foyer.svelte.ts";
  import { chemin, textes, type Langue } from "../lib/langue.ts";

  let {
    params,
    boutons,
    exemples,
    langue,
  }: { params: Parametres; boutons: Bouton[]; exemples: Exemple[]; langue: Langue } = $props();
  const t = $derived(textes(langue));
  const s = maakFoyer();

  const debut = (b: Bouton) => leesParameter(params, b.parametre) as number;
  /**
   * Bereik van de schuif, zo verschoven dat de waarde van 2027 precies op een stap valt. Anders rondt de browser die
   * waarde af en lijkt een regel veranderd.
   */
  function bereik(b: Bouton) {
    const d = debut(b);
    const rond = (x: number) => Number(x.toFixed(6));
    return {
      min: rond(d - Math.floor((d - b.min) / b.pas + 1e-9) * b.pas),
      max: rond(d + Math.floor((b.max - d) / b.pas + 1e-9) * b.pas),
    };
  }
  // svelte-ignore state_referenced_locally
  let valeurs = $state<Record<string, number>>(Object.fromEntries(boutons.map((b) => [b.id, debut(b)])));
  let copie = $state(false);
  let geladen = $state(false);

  const veranderd = $derived(boutons.filter((b) => Math.abs(valeurs[b.id]! - debut(b)) > 1e-9));
  const nieuw = $derived(
    appliquer(
      params,
      veranderd.map((b) => ({ parameter: b.parametre, zet: valeurs[b.id]! })),
      "labo",
    ),
  );
  const toon = (b: Bouton, x: number) =>
    b.type === "taux" ? pourcent(x, langue, 1) : b.type === "montant" ? euro(x, langue) : nombre(x, langue);

  // De stand van de knoppen staat in de link, zodat je hem kunt delen. Je eigen situatie nooit.
  $effect(() => {
    for (const deel of decodeURIComponent(location.hash.slice(1)).split("&")) {
      const [id, w] = deel.split("=");
      const b = boutons.find((k) => k.id === id);
      const v = Number(w);
      if (b && w && Number.isFinite(v)) valeurs[b.id] = Math.min(b.max, Math.max(b.min, v));
    }
    geladen = true;
  });
  $effect(() => {
    const hash = veranderd.map((b) => `${b.id}=${Number(valeurs[b.id]!.toFixed(4))}`).join("&");
    if (geladen) history.replaceState(null, "", hash ? `#${hash}` : location.pathname);
  });
  async function deel() {
    try {
      await navigator.clipboard.writeText(location.href);
      copie = true;
      setTimeout(() => (copie = false), 2500);
    } catch {
      /* geen klembord: de link staat in de adresbalk */
    }
  }

  const voor = $derived(calculer(s.foyer, params));
  const na = $derived(calculer(s.foyer, nieuw));
  const verschil = $derived(na.disponible - voor.disponible);
  const rijen = $derived([
    [t.res.net, voor.netAvantImpot, na.netAvantImpot],
    [t.res.impot, voor.impot.impot, na.impot.impot],
    [t.res.aides, voor.totalPrestations, na.totalPrestations],
    [t.res.disponible, voor.disponible, na.disponible],
  ] as [string, number, number][]);
  const lijst = $derived(
    exemples.map((x) => ({
      naam: x.libelle[langue],
      id: x.id,
      effet: calculer(x.foyer, nieuw).disponible - calculer(x.foyer, params).disponible,
    })),
  );
  const grootste = $derived(Math.max(1, ...lijst.map((x) => Math.abs(x.effet))));
  const klasse = (x: number) => (Math.round(x) > 0 ? "vooruit" : Math.round(x) < 0 ? "achteruit" : "gelijk");
</script>

<div class="lab">
  <section class="kaart" aria-labelledby="regles">
    <h2 id="regles">{t.labo.regles}</h2>
    {#each boutons as b (b.id)}
      <label class:anders={veranderd.includes(b)}>
        <span class="naam">{b.libelle[langue]}</span>
        <output class="num">{toon(b, valeurs[b.id]!)}</output>
        <input type="range" {...bereik(b)} step={b.pas} bind:value={valeurs[b.id]} />
        <small>{t.labo.actuel} {toon(b, debut(b))}</small>
      </label>
    {/each}
    <div class="knoppen">
      <button
        type="button"
        disabled={!veranderd.length}
        onclick={() => (valeurs = Object.fromEntries(boutons.map((b) => [b.id, debut(b)])))}
      >
        {t.labo.remettre}
      </button>
      <button type="button" onclick={deel} aria-live="polite">{copie ? t.labo.copie : t.labo.partager}</button
      >
    </div>
  </section>

  <div class="uitkomst">
    <section class="kaart" aria-labelledby="votre">
      <h2 id="votre">{t.labo.votre}</h2>
      <p class="notitie">{t.election.avec} <a href={chemin(langue)}>{t.election.modifier}</a></p>
      <p class="groot num {klasse(verschil)}" aria-live="polite">
        {euroSigne(verschil, langue)} <small>{t.res.paran}</small>
      </p>
      <table class="data">
        <thead>
          <tr><th></th><th>{t.labo.avant}</th><th>{t.labo.apres}</th><th>{t.labo.colonne}</th></tr>
        </thead>
        <tbody>
          {#each rijen as [naam, a, b] (naam)}
            <tr>
              <td>{naam}</td>
              <td class="num">{euro(a, langue)}</td>
              <td class="num">{euro(b, langue)}</td>
              <td class="num">{euroSigne(b - a, langue)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </section>
    <section class="kaart" aria-labelledby="exemples">
      <h2 id="exemples">{t.labo.exemples}</h2>
      <ul>
        {#each lijst as x (x.id)}
          <li>
            <span>{x.naam}</span>
            <strong class="num {klasse(x.effet)}">{euroSigne(x.effet, langue)}</strong>
            <span class="baan" aria-hidden="true">
              <i
                class={klasse(x.effet)}
                style:width="{(Math.abs(x.effet) / grootste) * 50}%"
                style:left={x.effet >= 0 ? "50%" : `${50 - (Math.abs(x.effet) / grootste) * 50}%`}
              ></i>
            </span>
          </li>
        {/each}
      </ul>
      <p class="notitie">{t.labo.effet}. {t.labo.limite}</p>
    </section>
  </div>
</div>

<style>
  .lab {
    display: grid;
    grid-template-columns: minmax(0, 400px) minmax(0, 1fr);
    gap: 20px;
    align-items: start;
  }
  @media (max-width: 900px) {
    .lab {
      grid-template-columns: minmax(0, 1fr);
    }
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
  label {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 2px 12px;
    padding: 10px 0;
    border-top: 1px solid var(--line);
  }
  label input,
  label small {
    grid-column: 1 / -1;
    width: 100%;
  }
  label small {
    color: var(--muted);
  }
  label.anders output {
    color: var(--accent);
    font-weight: 700;
  }
  .knoppen {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }
  .groot {
    font-size: clamp(32px, 6vw, 42px);
    font-weight: 700;
    letter-spacing: -0.02em;
    margin: 10px 0 14px;
    line-height: 1.1;
  }
  .groot small {
    font-size: 16px;
    font-weight: 400;
    color: var(--muted);
    letter-spacing: 0;
  }
  .kaart:has(table) {
    overflow-x: auto;
  }
  table.data td:first-child {
    white-space: normal;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 12px;
    padding: 8px 0;
    border-top: 1px solid var(--line);
    font-size: 15px;
  }
  .baan {
    grid-column: 1 / -1;
    position: relative;
    height: 10px;
    background: linear-gradient(var(--rand-invoer), var(--rand-invoer)) center / 1px 100% no-repeat;
  }
  .baan i {
    position: absolute;
    top: 0;
    height: 100%;
    border-radius: 2px;
  }
  i.vooruit {
    background: var(--gain);
  }
  i.achteruit {
    background: var(--loss);
  }
  .notitie {
    margin: 12px 0 0;
  }
  h2 + .notitie {
    margin-top: 0;
  }
</style>
