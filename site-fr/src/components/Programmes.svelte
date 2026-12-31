<script lang="ts">
  import { effetCandidat, type Candidat, type Parametres } from "@box1lab/engine-fr";
  import { date, deuxPoints, euroSigne } from "../lib/format.ts";
  import { maakFoyer } from "../lib/foyer.svelte.ts";
  import { chemin, textes, type Langue } from "../lib/langue.ts";

  let { params, candidats, langue }: { params: Parametres; candidats: Candidat[]; langue: Langue } = $props();
  const t = $derived(textes(langue));
  const s = maakFoyer();
  const lijst = $derived(candidats.map((c) => ({ c, e: effetCandidat(s.foyer, params, c) })));
  const klasse = (x: number) => (Math.round(x) > 0 ? "vooruit" : Math.round(x) < 0 ? "achteruit" : "gelijk");
</script>

<p class="notitie">{t.election.avec} <a href={chemin(langue)}>{t.election.modifier}</a></p>
<div class="lijst">
  {#each lijst as { c, e } (c.id)}
    <article class="kaart">
      <h2>{c.nom}</h2>
      <p class="notitie">{c.parti}</p>
      {#if c.mesures.length}
        <p class="groot num {klasse(e.total)}">{euroSigne(e.total, langue)} <small>{t.res.paran}</small></p>
        <ul class="maatregelen">
          {#each e.parMesure as m (m.mesure.id)}
            <li>
              <span>{m.mesure.libelle[langue]}</span>
              <strong class="num {klasse(m.effet)}">{euroSigne(m.effet, langue)}</strong>
              <small>
                {t.election.certitude[m.mesure.certitude]} · {t.election.source}{deuxPoints(langue)}
                <a href={m.mesure.source.url}>{m.mesure.source.titre}</a>, {date(
                  m.mesure.source.date,
                  langue,
                )}
                {#if m.mesure.explication}<br />{m.mesure.explication[langue]}{/if}
                {#if m.mesure.entree_en_vigueur}<br />{m.mesure.entree_en_vigueur[langue]}{/if}
              </small>
            </li>
          {/each}
          {#each e.hors_total as m (m.id)}
            <li>
              <span>{m.libelle[langue]}</span>
              <small>{t.election.certitude.basse}</small>
            </li>
          {/each}
        </ul>
      {:else}
        <p>{t.election.rien}</p>
      {/if}
      {#if c.non_calcule.length}
        <h3>{t.election.non_calcule}</h3>
        <ul>
          {#each c.non_calcule as n (n.fr)}
            <li>
              {n[langue]}{#if n.source}
                (<a href={n.source.url}>{t.election.source}</a>, {date(n.source.date, langue)}){/if}
            </li>
          {/each}
        </ul>
      {/if}
    </article>
  {/each}
</div>

<style>
  .lijst {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 16px;
    align-items: start;
    margin-top: 14px;
  }
  h2 {
    margin: 0;
    font-size: 20px;
  }
  h3 {
    margin: 16px 0 4px;
    font-size: 15px;
  }
  .notitie {
    margin: 2px 0 0;
  }
  .groot {
    font-size: 32px;
    font-weight: 700;
    margin: 12px 0;
    line-height: 1.1;
  }
  .groot small {
    font-size: 15px;
    font-weight: 400;
    color: var(--muted);
  }
  ul {
    margin: 0;
    padding-left: 20px;
    font-size: 15px;
  }
  .maatregelen {
    list-style: none;
    padding: 0;
  }
  .maatregelen li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 2px 12px;
    padding: 10px 0;
    border-top: 1px solid var(--line);
  }
  .maatregelen small {
    grid-column: 1 / -1;
    color: var(--muted);
  }
</style>
