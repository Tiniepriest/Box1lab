<script lang="ts">
  import { POSTEN, type PostId } from "@box1lab/engine";
  import { miljard } from "../../lib/format.ts";
  import Info from "../Info.svelte";

  /*
   * "Wat betekent het voor de overheid?": het effect per post in miljarden. Eén kolom in het Scenariolab; twee
   * kolommen en het verschil bij de verkiezingen (fase 52).
   */
  let {
    kolommen,
    postInfo = {},
  }: {
    kolommen: { naam: string; posten: Record<PostId, number>; saldoMld: number }[];
    /** Uitleg achter de (i) bij een post. */
    postInfo?: Partial<Record<PostId, string[]>>;
  } = $props();

  const twee = $derived(kolommen.length > 1);
  const tekst = (v: number) => (Math.abs(v) < 0.05 ? "–" : miljard(v));
</script>

<div class="tabel-wrap">
  <table class="data posten">
    <thead>
      <tr>
        <th>Post</th>
        {#if twee}
          {#each kolommen as k, i (i)}<th>{k.naam}</th>{/each}
          <th>Verschil</th>
        {:else}
          <th>Effect</th>
        {/if}
      </tr>
    </thead>
    <tbody>
      {#each POSTEN as post (post.id)}
        {@const waarden = twee
          ? [
              ...kolommen.map((k) => k.posten[post.id]),
              kolommen[1]!.posten[post.id] - kolommen[0]!.posten[post.id],
            ]
          : [kolommen[0]!.posten[post.id]]}
        <tr>
          <td
            >{post.label}{#if postInfo[post.id]}<Info
                tekst={postInfo[post.id]!}
                label="Uitleg bij {post.label}"
              />{/if}</td
          >
          {#each waarden as v, i (i)}
            <td class="num" class:vooruit={v > 0.05} class:achteruit={v < -0.05}>{tekst(v)}</td>
          {/each}
        </tr>
      {/each}
      <tr>
        <td><strong>Totaal</strong></td>
        {#each kolommen as k, i (i)}<td class="num"><strong>{miljard(k.saldoMld)}</strong></td>{/each}
        {#if twee}<td class="num"
            ><strong>{miljard(kolommen[1]!.saldoMld - kolommen[0]!.saldoMld)}</strong></td
          >{/if}
      </tr>
    </tbody>
  </table>
</div>

<style>
  /* position: relative houdt ook verborgen tekst binnen het schuifvak, zodat de pagina niet te breed wordt. */
  .tabel-wrap {
    overflow-x: auto;
    position: relative;
  }
  /* Lange namen van posten mogen afbreken, zodat het effect op een telefoon in beeld blijft. */
  .posten td:first-child {
    white-space: normal;
  }
</style>
