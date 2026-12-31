<script lang="ts">
  import type { Backend, SearchHit } from "../../lib/backend.ts";
  import { nameOf } from "../../lib/label.ts";
  import { drugHash, ui } from "../../lib/state.svelte.ts";

  let { backend, query }: { backend: Backend; query: string } = $props();
  const th = $derived(ui.lang === "th");
  let matches = $state<SearchHit[]>([]);
  let finished = $state(false);

  // A small worked example, verified against the EMA product record. Never substitute
  // an ingredient for the user's live request or merge a brand's evidence into a case.
  const exampleBrand = $derived(query.trim().toLowerCase() === "wegovy");
  $effect(() => {
    const term = exampleBrand ? "semaglutide" : query.trim();
    let current = true;
    matches = [];
    finished = false;
    void backend.search(term).then(result => {
      if (current) matches = result.hits.slice(0, 3);
    }).catch(() => {}).finally(() => { if (current) finished = true; });
    return () => { current = false; };
  });
</script>
{#if finished}
  <aside data-testid="prepared-alternatives" aria-label={th ? "ตรวจชื่อสารสำคัญ" : "Check the ingredient"}>
    <strong>{th ? "ค้นต่อจากแฟ้มที่มีอยู่" : "Continue with a prepared report"}</strong>
    {#if exampleBrand}
      <p>{th ? "เอกสารของ EMA ระบุสารสำคัญของ Wegovy ว่า semaglutide แฟ้มนี้แสดงข้อมูลระดับสารสำคัญ ไม่ใช่ข้อมูลเฉพาะผลิตภัณฑ์" : "EMA lists semaglutide as the active ingredient in Wegovy. The report covers the ingredient, not this specific brand or dose."}
        <a target="_blank" rel="noopener noreferrer" href="https://www.ema.europa.eu/en/medicines/human/EPAR/wegovy">{th ? "ตรวจที่ EMA" : "Check EMA"}</a>
      </p>
    {:else}
      <p>{th ? "หากใช้ชื่อการค้า ให้ตรวจชื่อสารสำคัญบนฉลากก่อนเปิดแฟ้ม ตรวจรูปแบบยาและความแรงแยกต่างหาก" : "Using a brand name? Check its active ingredient on the label. Confirm the strength and dosage form separately."}</p>
    {/if}
    <div>
      {#each matches as item (item.drug_id)}
        <a href={drugHash(item.drug_id)} lang="en">{nameOf(item)}</a>
      {/each}
      <a href="#/">{th ? "ค้นชื่อสารสำคัญอื่น" : "Search by ingredient"}</a>
    </div>
  </aside>
{/if}
<style>
  aside { background:var(--select); padding:16px 20px; border-radius:var(--r-panel);margin-bottom:20px }
  p { margin:5px 0; max-width:76ch }
  div { display:flex; gap:8px 24px; flex-wrap:wrap }
  div a {display:flex;align-items:center;min-height:44px;overflow-wrap:anywhere;font-weight:600}
  @media print {aside {display:none}}
</style>