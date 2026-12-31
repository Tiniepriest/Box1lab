<script lang="ts">
  import type { PointCourbe } from "@box1lab/engine-fr";
  import { euro } from "../lib/format.ts";
  import { textes, type Langue } from "../lib/langue.ts";

  /** Lijnen van netto en besteedbaar bij oplopend bruto; alles per maand. */
  let { points, brut, langue }: { points: PointCourbe[]; brut: number; langue: Langue } = $props();
  const t = $derived(textes(langue).res);

  const B = 640;
  const H = 300;
  const L = 62;
  const O = 34;
  const max = $derived(points.at(-1)!.brut / 12);
  const x = (v: number) => L + (v / max) * (B - L - 12);
  const y = (v: number) => H - O - (v / max) * (H - O - 12);
  const pad = (k: "net" | "disponible") =>
    points.map((p, i) => `${i ? "L" : "M"}${x(p.brut / 12).toFixed(1)} ${y(p[k] / 12).toFixed(1)}`).join("");
  const stappen = $derived([0, 1, 2, 3, 4].map((i) => (i * max) / 4));

  let aanwijzer = $state<number | null>(null);
  const dichtbij = (b: number) =>
    points.reduce((a, p) => (Math.abs(p.brut - b) < Math.abs(a.brut - b) ? p : a), points[0]!);
  const punt = $derived(dichtbij(aanwijzer ?? brut));
  function beweeg(e: PointerEvent) {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    const v = (((e.clientX - r.left) / r.width) * B - L) / (B - L - 12);
    aanwijzer = Math.min(1, Math.max(0, v)) * max * 12;
  }
</script>

<figure>
  <div class="legenda">
    <span><i class="lijn sterk"></i>{t.disponible}</span>
    <span><i class="lijn zacht"></i>{t.courbe_net}</span>
  </div>
  <svg
    viewBox="0 0 {B} {H}"
    role="img"
    aria-label={t.courbe_texte}
    onpointermove={beweeg}
    onpointerleave={() => (aanwijzer = null)}
  >
    {#each stappen as s (s)}
      <line x1={L} x2={B - 12} y1={y(s)} y2={y(s)} class="raster" />
      <text x={L - 8} y={y(s) + 4} text-anchor="end">{euro(s, langue)}</text>
      <text x={x(s)} y={H - 12} text-anchor={s === max ? "end" : "middle"}>{euro(s, langue)}</text>
    {/each}
    <path d={pad("net")} class="zacht" />
    <path d={pad("disponible")} class="sterk" />
    <line x1={x(punt.brut / 12)} x2={x(punt.brut / 12)} y1="12" y2={H - O} class="wijzer" />
    <circle cx={x(punt.brut / 12)} cy={y(punt.disponible / 12)} r="6" />
  </svg>
  <figcaption class="num">
    {t.brut} <strong>{euro(punt.brut / 12, langue)}</strong> · {t.net}
    <strong>{euro(punt.net / 12, langue)}</strong> · {t.disponible}
    <strong>{euro(punt.disponible / 12, langue)}</strong>
  </figcaption>
</figure>

<style>
  figure {
    margin: 0;
  }
  svg {
    width: 100%;
    height: auto;
    touch-action: pan-y;
  }
  text {
    font-size: 12px;
    fill: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .raster {
    stroke: var(--line);
  }
  path {
    fill: none;
    stroke-width: 2.5;
    stroke-linejoin: round;
  }
  path.sterk {
    stroke: var(--accent);
  }
  path.zacht {
    stroke: var(--zero);
    stroke-dasharray: 5 4;
    stroke-width: 2;
  }
  .wijzer {
    stroke: var(--rand-invoer);
    stroke-dasharray: 2 3;
  }
  circle {
    fill: var(--accent);
    stroke: var(--panel);
    stroke-width: 2;
  }
  .legenda {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 18px;
    font-size: 13px;
    margin-bottom: 6px;
  }
  .lijn {
    display: inline-block;
    width: 18px;
    margin-right: 6px;
    vertical-align: 4px;
    border-top: 2.5px solid var(--accent);
  }
  .lijn.zacht {
    border-top: 2px dashed var(--zero);
  }
  figcaption {
    font-size: 14px;
    margin-top: 4px;
  }
  @media (max-width: 480px) {
    text {
      font-size: 19px;
    }
  }
</style>
