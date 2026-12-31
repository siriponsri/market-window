<script lang="ts">
  import type { ProjectedRow } from "../../../lib/g3/index.ts";
  import { formatDay } from "../../../lib/dates.ts";
  import type { RichSource } from "./SourceDrawer.svelte";

  let { rows, lang, onsource }: {
    rows: ProjectedRow[];
    lang: "en" | "th";
    onsource: (event: Event, label: string, sources: RichSource[]) => void;
  } = $props();

  const S = {
    en: {
      title: "Thai public-sector median prices",
      meta: "Announced {d}",
      note: "Each price is the reference price that Thai state agencies use when they buy the medicine, in baht including VAT. It does not show sales, demand or the price actually paid.",
      match: "Rows are matched by medicine name and may use a salt form. Combination products and names written differently are left out, so a missing row does not prove that there is no price.",
      name: "Medicine as listed",
      form: "Form and strength",
      pack: "Priced per",
      price: "Price (baht)",
      source: "Source",
      sourceFor: "Source for {what}",
    },
    th: {
      title: "ราคากลางยาภาครัฐของไทย",
      meta: "ประกาศ ณ วันที่ {d}",
      note: "ราคาแต่ละรายการคือราคากลางที่หน่วยงานของรัฐใช้ในการจัดซื้อยา หน่วยเป็นบาทและรวมภาษีมูลค่าเพิ่มแล้ว ตัวเลขนี้ไม่ได้บอกยอดขาย ความต้องการ หรือราคาที่ซื้อจริง",
      match: "ระบบจับคู่จากชื่อยา ซึ่งอาจเป็นชื่อรูปเกลือ โดยไม่รวมยาสูตรผสมและชื่อที่เขียนต่างออกไป การไม่มีแถวจึงไม่ได้ยืนยันว่ายานั้นไม่มีราคากลาง",
      name: "ชื่อยาตามประกาศ",
      form: "รูปแบบและความแรง",
      pack: "ราคาต่อ",
      price: "ราคา (บาท)",
      source: "แหล่งที่มา",
      sourceFor: "แหล่งที่มาของ {what}",
    },
  };
  const t = $derived(S[lang]);
  // The notice gives the units in Thai only.
  const UNITS: Record<string, string> = {
    "เม็ด": "tablet", "แคปซูล": "capsule", "ไวแอล": "vial", "ไซรินจ์": "syringe", "ด้าม": "pen",
    "ขวด": "bottle", "กล่อง": "box", "แผ่น": "patch", "บลิสเตอร์": "blister pack",
  };
  function unit(value: string): { text: string; lang: "en" | "th" } {
    const [count, name] = value.split(" ");
    const english = lang === "en" ? UNITS[name] : undefined;
    return english ? { text: `${count} ${english}${count === "1" ? "" : "s"}`, lang: "en" } : { text: value, lang: "th" };
  }
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const baht = $derived(new Intl.NumberFormat(lang === "th" ? "th-TH" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const detail = (row: ProjectedRow) => [text(row.form), text(row.strength)].filter(Boolean).join(", ");
</script>

<section class="panel mt5" aria-labelledby="mk-thai-h" data-testid="market-thai-prices">
  <div class="panel-head"><h2 id="mk-thai-h">{t.title}</h2><span class="panel-meta">{t.meta.replace("{d}", formatDay(text(rows[0]?.period), lang))}</span></div>
  <div class="panel-body">
    <p>{t.note}</p>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="twrap" tabindex="0" role="region" aria-label={t.title}>
      <table class="rows">
        <caption class="sr-only">{t.title}</caption>
        <thead><tr>
          <th scope="col">{t.name}</th><th scope="col">{t.form}</th><th scope="col">{t.pack}</th><th scope="col" class="c-num">{t.price}</th><th scope="col">{t.source}</th>
        </tr></thead>
        <tbody>
          {#each rows as row (row.id)}
            {@const label = `${text(row.originalName)}, ${detail(row)}`}
            {@const per = unit(text(row.pack))}
            <tr>
              <td data-label={t.name} lang="en">{text(row.originalName)}</td>
              <td data-label={t.form} lang="en">{detail(row)}</td>
              <td data-label={t.pack} lang={per.lang}>{per.text}</td>
              <td data-label={t.price} class="c-num"><b>{baht.format(Number(row.value))}</b></td>
              <td data-label={t.source}><button type="button" class="cite" aria-label={t.sourceFor.replace("{what}", label)} onclick={(event) => onsource(event, label, row.sourceRefs as RichSource[])}>{t.source}</button></td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <p class="small">{t.match}</p>
  </div>
</section>

<style>
  .mt5 { margin-top: var(--s5); }
  .twrap { overflow-x: auto; margin: var(--s3) 0; }
  .twrap:focus-visible, .cite:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .cite { white-space: nowrap; min-height: 32px; font-size: var(--t-md); font-weight: 600; }
  .c-num { text-align: right; font-variant-numeric: tabular-nums; }
  @media (max-width: 640px) {
    .rows thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .rows, .rows tbody, .rows tr, .rows td { display: block; width: 100%; }
    .rows tbody tr { border-bottom: 1px solid var(--line); padding: var(--s2) 0; }
    .rows tbody td { border: 0; padding: 4px 0; text-align: left; }
    .rows td::before { content: attr(data-label); display: block; font-size: var(--t-md); font-weight: 600; color: var(--muted); }
  }
</style>
