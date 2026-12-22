<script lang="ts">
  import { aansluiting, loonstrook, type Invoer, type Parameters, type Resultaat } from "@box1lab/engine";
  import { euro } from "../lib/format.ts";

  /*
   * Vakjes onder de zin bovenaan: loon per maand, vakantiegeld, 13e maand en bonus, bruto en netto, om met de
   * loonstrook te vergelijken (D-074); wat via de aangifte terugkomt of bij moet en de toeslagen, zodat de vakjes
   * optellen tot het bedrag bovenaan (D-101); en de box 3-belasting per jaar, die daar los van staat (D-076).
   */
  let { params, invoer, r }: { params: Parameters; invoer: Invoer; r: Resultaat } = $props();

  /** `kop` staat klein voor het bedrag, zoals "netto". */
  type Vakje = { label: string; bedrag: number; sub: string; kop?: string };

  const a = $derived(aansluiting(invoer, params, r));
  const stroken = $derived(loonstrook(invoer, params));
  const metExtras = $derived(stroken.some((s) => s.vakantiegeld || s.dertiendeMaand || s.bonus));

  const vakjes = $derived.by(() => {
    const v: Vakje[] = stroken.flatMap((s) => {
      const wie = invoer.personen.length > 1 ? (s.persoon === 0 ? " (jij)" : " (partner)") : "";
      const x: Vakje[] = [
        {
          label: `${s.uitkering ? "Uitkering" : "Loon"} per maand${wie}`,
          bedrag: s.nettoPerMaand,
          sub: `bruto ${euro(s.brutoPerMaand)}${s.vakantiegeldInMaand ? ", met vakantiegeld" : ""}`,
          kop: "netto",
        },
      ];
      if (s.vakantiegeld)
        x.push({
          label: `Vakantiegeld${wie}`,
          bedrag: s.vakantiegeld.netto,
          sub: `bruto ${euro(s.vakantiegeld.bruto)}`,
          kop: "netto",
        });
      if (s.dertiendeMaand)
        x.push({
          label: `13e maand${wie}`,
          bedrag: s.dertiendeMaand.netto,
          sub: `bruto ${euro(s.dertiendeMaand.bruto)}`,
          kop: "netto",
        });
      if (s.bonus)
        x.push({
          label: `Bonus${wie}`,
          bedrag: s.bonus.netto,
          sub: `bruto ${euro(s.bonus.bruto)}`,
          kop: "netto",
        });
      return x;
    });

    // Via de aangifte: alles wat niet op de loonstrook staat. Kan dat niet sluitend (zzp, AOW, een jaarbedrag), dan
    // alleen de eigen woning.
    const aangifte = a ? a.viaAangifte : invoer.wonen === "koop" ? r.eigenWoning : 0;
    if (Math.abs(aangifte) >= 12) {
      const wat: string[] = [];
      if (invoer.wonen === "koop")
        wat.push(
          invoer.hypotheekrenteAftrekbaar === false || r.eigenWoning < 0
            ? "eigenwoningforfait"
            : "hypotheekrente min eigenwoningforfait",
        );
      if (a && Math.abs(a.viaAangifte - a.eigenWoning) >= 12)
        wat.push("kortingen die niet op je loonstrook staan");
      v.push({
        label: aangifte > 0 ? "Terug van de Belastingdienst" : "Bijbetalen aan de Belastingdienst",
        bedrag: Math.abs(aangifte) / 12,
        sub: `per maand: ${wat.join(", ")}`,
      });
    }
    const toeslagen = r.toeslagen + r.kinderbijslag;
    if (toeslagen >= 12)
      v.push({
        label:
          r.kinderbijslag > 0
            ? r.toeslagen > 0
              ? "Toeslagen en kinderbijslag"
              : "Kinderbijslag"
            : "Toeslagen",
        bedrag: toeslagen / 12,
        sub: "per maand",
      });
    return v;
  });

  // Tellen de vakjes op tot het bedrag bovenaan? Dan zeggen we dat, met de extra's over het jaar verdeeld.
  const sluitend = $derived(a !== null && vakjes.length > 1);
</script>

{#if vakjes.length || r.box3 > 0}
  <ul class="loonstrook">
    {#each vakjes as v (v.label)}
      <li>
        <span class="l">{v.label}</span>
        <span class="t">{v.sub}</span>
        <span class="w"
          >{#if v.kop}<span class="t">{v.kop}</span>{/if}
          {euro(v.bedrag)}</span
        >
      </li>
    {/each}
    {#if r.box3 > 0}
      <li class="box3">
        <span class="l">Box 3-belasting</span>
        <span class="t">per jaar</span>
        <span class="w">{euro(r.box3)}</span>
      </li>
    {/if}
  </ul>
  {#if sluitend}
    <p class="notitie som">
      Samen is dit het bedrag hierboven{metExtras
        ? ", als je wat je één keer per jaar krijgt over twaalf maanden verdeelt"
        : ""}{r.box3 > 0 ? ". De box 3-belasting staat daar los van" : ""}.
    </p>
  {/if}
{/if}

<style>
  /* Even breed als de kerngetallen eronder: de vakjes verdelen de hele breedte. */
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
    gap: 12px;
  }
  li {
    display: flex;
    flex-direction: column;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: var(--schaduw);
    padding: 8px 12px;
  }
  .l,
  .t {
    font-size: 12px;
    font-weight: 400;
    color: var(--muted);
  }
  .l {
    margin-bottom: 2px;
  }
  .som {
    margin: 6px 0 0;
  }
  .w {
    font-size: 18px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
</style>
