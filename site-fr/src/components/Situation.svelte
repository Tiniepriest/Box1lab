<script lang="ts">
  import { calculer, courbe, tauxMarginal, type Parametres } from "@box1lab/engine-fr";
  import { deuxPoints, euro, nombre, pourcent } from "../lib/format.ts";
  import { maakFoyer } from "../lib/foyer.svelte.ts";
  import { textes, type Langue } from "../lib/langue.ts";
  import Courbe from "./Courbe.svelte";
  import FoyerForm from "./FoyerForm.svelte";

  let { params, langue }: { params: Parametres; langue: Langue } = $props();
  const t = $derived(textes(langue).res);
  const s = maakFoyer();

  let periode = $state<"mois" | "an">("mois");
  const deel = $derived(periode === "mois" ? 12 : 1);
  const r = $derived(calculer(s.foyer, params));
  const marginal = $derived(tauxMarginal(s.foyer, params));
  const inkomen = $derived(s.foyer.adultes.some((a) => a.situation !== "sans"));
  const premier = $derived(s.foyer.adultes[0]!);
  const punten = $derived(
    premier.situation === "sans"
      ? []
      : courbe(s.foyer, params, Math.max(72000, Math.ceil((premier.brut * 1.4) / 12000) * 12000), 600),
  );
  const e = (x: number) => euro(x / deel, langue);

  const regels = $derived([
    { label: t.brut, bedrag: r.brut, soort: "som" },
    { label: t.cotisations, bedrag: -r.cotisations, soort: "min" },
    { label: t.csg, bedrag: -r.csgCrds, soort: "min" },
    { label: t.net, bedrag: r.netAvantImpot, soort: "som" },
    { label: t.impot, bedrag: -r.impot.impot, soort: "min" },
    { label: t.aides, bedrag: r.totalPrestations, soort: "plus" },
  ]);
  const breedste = $derived(Math.max(r.brut, r.disponible, 1));
  const aides = $derived(
    [
      [t.af, r.prestations.allocationsFamiliales],
      [t.cf, r.prestations.complementFamilial],
      [t.ars, r.prestations.rentreeScolaire],
      [t.asf, r.prestations.soutienFamilial],
      [t.pa, r.prestations.primeActivite],
    ].filter((x): x is [string, number] => (x[1] as number) > 0),
  );
  const ontbreekt = $derived([
    ...(s.foyer.logementSansCharge ? [] : [t.apl]),
    ...(s.foyer.enfants.some((x) => x < 3) ? [t.paje] : []),
    ...(s.foyer.adultes.some((a) => a.situation === "sans") || r.brut < 12000 ? [t.rsa] : []),
    ...(s.foyer.adultes.some((a) => a.situation === "salarie") ? [t.mutuelle] : []),
    t.credits,
  ]);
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
    <section class="kaart" aria-labelledby="res">
      <div class="kop">
        <h2 id="res">{t.titre}</h2>
        <div class="keuze">
          <button type="button" aria-pressed={periode === "mois"} onclick={() => (periode = "mois")}>
            {t.mois}
          </button>
          <button type="button" aria-pressed={periode === "an"} onclick={() => (periode = "an")}
            >{t.an}</button
          >
        </div>
      </div>
      <p class="groot num" aria-live="polite">
        {e(r.disponible)} <small>{periode === "mois" ? t.parmois : t.paran}</small>
      </p>
      <table class="som">
        <tbody>
          {#each regels as x (x.label)}
            <tr class={x.soort}>
              <th scope="row">{x.label}</th>
              <td class="balk" aria-hidden="true">
                <i style:width="{(Math.abs(x.bedrag) / breedste) * 100}%"></i>
              </td>
              <td class="num">{x.soort === "plus" && x.bedrag > 0 ? "+ " : ""}{e(x.bedrag)}</td>
            </tr>
          {/each}
          <tr class="som eind">
            <th scope="row">{t.disponible}</th>
            <td class="balk" aria-hidden="true"><i style:width="{(r.disponible / breedste) * 100}%"></i></td>
            <td class="num">{e(r.disponible)}</td>
          </tr>
        </tbody>
      </table>
      {#if aides.length}
        <h3>{t.detail_aides}</h3>
        <table class="data">
          <tbody>
            {#each aides as [naam, bedrag] (naam)}
              <tr>
                <td>{naam}</td>
                <td class="num">{e(bedrag)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
        {#if r.prestations.primeActivite > 0}<p class="notitie">{t.demande}</p>{/if}
      {/if}
      <p class="notitie">
        {t.attention}{deuxPoints(langue)}{ontbreekt.join(langue === "fr" ? "\u00a0; " : "; ")}.
      </p>
    </section>

    {#if inkomen && r.brut > 0}
      <div class="kerngetallen">
        <div class="kerngetal">
          <div class="l">{t.marginal}</div>
          <div class="w">{euro((1 - marginal) * 100, langue)}</div>
          <div class="t">
            {marginal > 1 ? t.marginal_seuil : t.marginal_texte}
          </div>
        </div>
        <div class="kerngetal">
          <div class="l">{t.tranche}</div>
          <div class="w">{pourcent(r.impot.tranche, langue)}</div>
          <div class="t">{t.tranche_texte}</div>
        </div>
        <div class="kerngetal">
          <div class="l">{t.moyen}</div>
          <div class="w">{euro((r.impot.impot / r.netAvantImpot) * 100, langue, 2)}</div>
          <div class="t">
            {t.moyen_texte}
            {#if r.impot.decote > 0 && r.impot.impot > 0}
              {t.decote.replace("{montant}", euro(r.impot.decote, langue))}
            {/if}
          </div>
        </div>
        <div class="kerngetal">
          <div class="l">{t.parts}</div>
          <div class="w">{nombre(r.impot.parts, langue)}</div>
          <div class="t">{r.impot.plafonne ? t.parts_texte : t.parts_simple}</div>
        </div>
      </div>
    {/if}

    {#if punten.length}
      <section class="kaart" aria-labelledby="courbe">
        <h2 id="courbe">{t.courbe}</h2>
        <p class="notitie">{t.courbe_texte}</p>
        <Courbe points={punten} brut={premier.brut} {langue} />
      </section>
    {/if}
  </div>
</div>

<style>
  .uitkomst {
    display: grid;
    gap: 16px;
    min-width: 0;
  }
  h2 {
    margin: 0;
    font-size: 20px;
  }
  h3 {
    margin: 20px 0 6px;
    font-size: 16px;
  }
  .kop {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .keuze {
    display: flex;
    gap: 6px;
  }
  .groot {
    font-size: clamp(34px, 7vw, 46px);
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.1;
    margin: 10px 0 14px;
  }
  .groot small {
    font-size: 16px;
    font-weight: 400;
    color: var(--muted);
    letter-spacing: 0;
  }
  table.som {
    width: 100%;
    border-collapse: collapse;
  }
  .som th {
    text-align: left;
    font-weight: 400;
    font-size: 15px;
    padding: 7px 10px 7px 0;
  }
  .som td {
    padding: 7px 0;
    text-align: right;
    white-space: nowrap;
  }
  .som .balk {
    width: 42%;
    padding-right: 14px;
  }
  .balk i {
    display: block;
    height: 12px;
    border-radius: 3px;
    background: var(--accent);
    min-width: 1px;
  }
  .min .balk i {
    background: var(--loss2);
  }
  .plus .balk i {
    background: var(--gain);
  }
  tr.som th,
  tr.som td.num {
    font-weight: 600;
  }
  tr.eind {
    border-top: 2px solid var(--fg);
  }
  table.data td {
    white-space: normal;
  }
  .notitie {
    margin: 12px 0 0;
  }
  @media (max-width: 480px) {
    .som .balk {
      display: none;
    }
  }
</style>
