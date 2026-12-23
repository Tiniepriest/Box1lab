<script lang="ts">
  import {
    aansluiting,
    loonstrook,
    overVanInkomen,
    type Invoer,
    type Parameters,
    type Resultaat,
  } from "@box1lab/engine";
  import { euro } from "../lib/format.ts";
  import { toeslagenNaam } from "../lib/rekensom.ts";

  /*
   * Twee lijstjes onder de rekensom (D-113, eerder vakjes: D-074, D-076, D-101): wat elke maand op je rekening komt
   * (netto loon, wat via de aangifte terugkomt of bij moet, toeslagen) en wat je één keer per jaar krijgt
   * (vakantiegeld, 13e maand, bonus). Als alles op een loonstrook staat, tellen ze samen op tot het bedrag bovenaan.
   */
  let { params, invoer, r }: { params: Parameters; invoer: Invoer; r: Resultaat } = $props();

  /** Een regel; `bedrag` is al afgerond op hele euro's, zodat de totalen kloppen met wat er staat. */
  type Regel = { label: string; bedrag: number; sub?: string };

  const a = $derived(aansluiting(invoer, params, r));
  const stroken = $derived(loonstrook(invoer, params));
  // Tellen de lijstjes op tot het bedrag bovenaan?
  const sluitend = $derived(a !== null);

  const wieVan = (persoon: number) =>
    invoer.personen.length > 1 ? (persoon === 0 ? " (jij)" : " (partner)") : "";

  const perMaand = $derived.by(() => {
    const m: Regel[] = stroken.map((s) => ({
      label: `${s.uitkering ? "Uitkering" : "Loon"}${wieVan(s.persoon)}`,
      bedrag: Math.round(s.nettoPerMaand),
      sub: `bruto ${euro(s.brutoPerMaand)}${s.vakantiegeldInMaand ? ", met vakantiegeld" : ""}`,
    }));
    // Via de aangifte: alles wat niet op de loonstrook staat. Kan dat niet sluitend (zzp, AOW, een jaarbedrag), dan
    // alleen de eigen woning.
    const aangifte = a ? a.viaAangifte : invoer.wonen === "koop" ? r.eigenWoning : 0;
    if (Math.abs(aangifte) >= 12) {
      const wat: string[] = [];
      if (invoer.wonen === "koop")
        wat.push(
          invoer.hypotheekrenteAftrekbaar === false || r.eigenWoning < 0
            ? "eigenwoningforfait"
            : "hypotheekrenteaftrek",
        );
      if (a && Math.abs(a.viaAangifte - a.eigenWoning) >= 12)
        wat.push("kortingen die niet op je loonstrook staan");
      m.push({
        label: aangifte > 0 ? "Terug van de Belastingdienst" : "Bijbetalen aan de Belastingdienst",
        bedrag: Math.round(aangifte / 12),
        sub: wat.join(", "),
      });
    }
    const toeslagen = r.toeslagen + r.kinderbijslag;
    if (toeslagen >= 12) m.push({ label: toeslagenNaam(r), bedrag: Math.round(toeslagen / 12) });
    return m;
  });

  const perJaar = $derived(
    stroken.flatMap((s) =>
      (
        [
          ["Vakantiegeld", s.vakantiegeld],
          ["13e maand", s.dertiendeMaand],
          ["Bonus", s.bonus],
        ] as const
      ).flatMap(([naam, x]) =>
        x
          ? [
              {
                label: `${naam}${wieVan(s.persoon)}`,
                bedrag: Math.round(x.netto),
                sub: `bruto ${euro(x.bruto)}`,
              },
            ]
          : [],
      ),
    ),
  );

  const som = (x: Regel[]) => x.reduce((t, v) => t + v.bedrag, 0);
  // Komt er niets één keer per jaar, dan is "elke maand" precies het bedrag bovenaan: wat de afronding scheelt,
  // gaat in de regel van de Belastingdienst (of anders de eerste regel).
  const maandRegels = $derived.by(() => {
    if (!sluitend || perJaar.length || perMaand.length < 2) return perMaand;
    const verschil = Math.round(overVanInkomen(r) / 12) - som(perMaand);
    const i = Math.max(
      0,
      perMaand.findIndex((v) => v.label.endsWith("Belastingdienst")),
    );
    return perMaand.map((v, j) => (j === i ? { ...v, bedrag: v.bedrag + verschil } : v));
  });

  const voetnoot = $derived(
    [
      sluitend && perJaar.length
        ? `Verdeel je wat je één keer per jaar krijgt over twaalf maanden, dan kom je op ${euro(overVanInkomen(r) / 12)} per maand.`
        : "",
      r.box3 > 0 ? `De box 3-belasting zit niet in het bedrag bovenaan: ${euro(r.box3)} per jaar.` : "",
    ]
      .filter(Boolean)
      .join(" ")
      // Een bedrag niet over twee regels.
      .replaceAll("€ ", "€\u00a0"),
  );
</script>

{#snippet lijst(titel: string, regels: Regel[], totaal: string)}
  <section>
    <h3>{titel}</h3>
    <ul>
      {#each regels as v (v.label)}
        <li>
          <span
            >{v.label}{#if v.sub}<span class="sub">{v.sub}</span>{/if}</span
          >
          <span class="num">{euro(v.bedrag)}</span>
        </li>
      {/each}
      {#if sluitend && regels.length > 1}
        <li class="totaal"><span>{totaal}</span><span class="num">{euro(som(regels))}</span></li>
      {/if}
    </ul>
  </section>
{/snippet}

{#if maandRegels.length || perJaar.length || voetnoot}
  <div class="kaart">
    {#if maandRegels.length || perJaar.length}
      <div class="loonstrook">
        {#if maandRegels.length}{@render lijst("Elke maand op je rekening", maandRegels, "Elke maand")}{/if}
        {#if perJaar.length}{@render lijst("Eén keer per jaar", perJaar, "Per jaar")}{/if}
      </div>
    {/if}
    {#if voetnoot}<p class="notitie voetnoot">{voetnoot}</p>{/if}
  </div>
{/if}

<style>
  .loonstrook {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 18px 28px;
  }
  h3 {
    font-size: 15px;
    margin: 0 0 2px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 7px 0;
    border-bottom: 1px solid var(--line);
    font-size: 15px;
  }
  li:last-child {
    border-bottom: none;
  }
  .sub {
    display: block;
    font-size: 13px;
    color: var(--muted);
  }
  .num {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .totaal {
    font-weight: 700;
  }
  .voetnoot {
    margin: 14px 0 0;
  }
  .voetnoot:first-child {
    margin-top: 0;
  }
</style>
