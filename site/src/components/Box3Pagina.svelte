<script lang="ts">
  import type { Box3Werkelijk, Invoer, Parameters } from "@box1lab/engine";
  import { SITUATIE_GEWIJZIGD, leesInvoer, voorbeeldInvoer } from "../lib/opslag.ts";
  import Box3Later from "./Box3Later.svelte";

  /*
   * Het tabblad box 3 in een later jaar (fase 41): de situatie uit de kolom ernaast, of een voorbeeld, en de
   * rekenhulp. Spaargeld en beleggingen kun je hier ook los invullen, zodat de pagina op zichzelf werkt; dat
   * verandert alleen deze berekening, niet je opgeslagen situatie.
   */
  let {
    params,
    regels,
    voorbeeldParams,
  }: {
    /** Het jaar waarmee we vergelijken. */
    params: Parameters;
    regels: Box3Werkelijk;
    /** De parameters van dit jaar: het voorbeeld verdient modaal, net als in de kolom ernaast. */
    voorbeeldParams: Parameters;
  } = $props();

  const voorbeeld = () => voorbeeldInvoer(voorbeeldParams);
  let invoer = $state<Invoer>(voorbeeld());
  let spaargeld = $state<number>(0);
  let beleggingen = $state<number>(0);
  $effect(() => {
    const lees = () => {
      // Uit een gewone variabele lezen, niet uit de state: anders hangt dit effect van zichzelf af.
      const nieuw = leesInvoer() ?? voorbeeld();
      invoer = nieuw;
      spaargeld = nieuw.vermogen;
      beleggingen = nieuw.beleggingen;
    };
    lees();
    window.addEventListener(SITUATIE_GEWIJZIGD, lees);
    return () => window.removeEventListener(SITUATIE_GEWIJZIGD, lees);
  });

  const samen = $derived(invoer.personen.length > 1);
  const bedrag = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : 0);
  const metBezit = $derived<Invoer>({
    ...invoer,
    vermogen: bedrag(spaargeld),
    beleggingen: bedrag(beleggingen),
  });
</script>

<div class="box3pagina">
  <section class="kaart bezit" aria-labelledby="titel-bezit">
    <h2 id="titel-bezit">{samen ? "Jullie" : "Je"} spaargeld en beleggingen</h2>
    <div class="velden">
      <label>
        <span>Spaargeld{samen ? " (samen)" : ""}</span>
        <span class="invoer"
          >€ <input
            type="number"
            min="0"
            step="1000"
            bind:value={spaargeld}
            aria-label="Spaargeld in euro"
          /></span
        >
      </label>
      <label>
        <span>Beleggingen{samen ? " (samen)" : ""}</span>
        <span class="invoer"
          >€ <input
            type="number"
            min="0"
            step="1000"
            bind:value={beleggingen}
            aria-label="Beleggingen in euro"
          /></span
        >
      </label>
    </div>
    <p class="notitie">
      Op 1 januari. Overgenomen uit {samen ? "jullie" : "je"} situatie; wat je hier verandert, geldt alleen voor
      deze pagina.
    </p>
  </section>
  <Box3Later {params} {regels} invoer={metBezit} kop={`Wat betekent het voor ${samen ? "jullie" : "jou"}?`} />
</div>

<style>
  .box3pagina {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  h2 {
    font-size: 20px;
    margin: 0 0 8px;
  }
  .velden {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-width: 460px;
  }
  .velden label {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 4px 12px;
  }
  .invoer {
    white-space: nowrap;
    color: var(--muted);
  }
  .invoer input {
    width: 8em;
    text-align: right;
  }
  .notitie {
    margin: 10px 0 0;
  }
</style>
