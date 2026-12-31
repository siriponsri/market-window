<script lang="ts" module>
  import type { ProjectedRow } from "../../../lib/g3/index.ts";

  const PATENT = "orangeBookPatentListing";
  const EXCLUSIVITY = "orangeBookExclusivity";
  export const isUsListing = (r: ProjectedRow) => r.kind === PATENT || r.kind === EXCLUSIVITY;

  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

  export interface Listing { key: string; date: string; products: string[]; rows: ProjectedRow[] }
  export interface Patent extends Listing { baseDate: string; paediatricDate: string; substance: boolean; product: boolean; codes: string[]; delist: boolean; keptDate: string }

  /** Evidence rows either hold one FDA application, or repeat the FDA product key of each presentation. */
  function productOf(r: ProjectedRow): string {
    const [type, number] = str(r.productKey).split(":");
    const application = str(r.application) || (number ? `${type === "A" ? "ANDA" : "NDA"}${number}` : "");
    return [str(r.tradeName) || str(r.identity), application].filter(Boolean).join(", ");
  }
  function grouped(rows: ProjectedRow[], keyOf: (r: ProjectedRow) => string): [string, ProjectedRow[]][] {
    const groups = new Map<string, ProjectedRow[]>();
    for (const r of rows) groups.set(keyOf(r), [...(groups.get(keyOf(r)) ?? []), r]);
    return [...groups];
  }
  const latest = (rows: ProjectedRow[]) => rows.map((r) => str(r.listedDate)).sort().at(-1) ?? "";
  const newestFirst = (a: Listing, b: Listing) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key);
  const productsOf = (rows: ProjectedRow[]) => [...new Set(rows.map(productOf))].sort();

  /** One entry per patent number. FDA lists the paediatric extension as a second date of the same patent. */
  export function patentsOf(rows: ProjectedRow[]): Patent[] {
    const number = (r: ProjectedRow) => str(r.listedPatentNumber).split("*")[0];
    const removal = (r: ProjectedRow) => r.delistRequested === true || r.delistFlag === "Y";
    const extended = (r: ProjectedRow) => r.paediatricExtension === true || str(r.listedPatentNumber).endsWith("*PED");
    return grouped(rows.filter((r) => r.kind === PATENT), number).map(([key, own]) => ({
      key, rows: own, products: productsOf(own), date: latest(own),
      baseDate: latest(own.filter((r) => !extended(r))), paediatricDate: latest(own.filter(extended)),
      substance: own.some((r) => r.drugSubstance === true || r.drugSubstanceFlag === "Y"),
      product: own.some((r) => r.drugProduct === true || r.drugProductFlag === "Y"),
      codes: [...new Set(own.flatMap((r) => [...list(r.useCodes), str(r.useCode)]).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, "en", { numeric: true })),
      delist: own.some(removal), keptDate: latest(own.filter((r) => !removal(r))),
    })).sort(newestFirst);
  }
  export function exclusivitiesOf(rows: ProjectedRow[]): Listing[] {
    return grouped(rows.filter((r) => r.kind === EXCLUSIVITY), (r) => `${str(r.exclusivityCode)} ${str(r.listedDate)}`)
      .map(([, own]) => ({ key: str(own[0].exclusivityCode), rows: own, products: productsOf(own), date: latest(own) }))
      .sort(newestFirst);
  }
</script>

<script lang="ts">
  import { formatDay } from "../../../lib/dates.ts";
  import { sourcesFor, type DrawerEntry, type RichSource } from "./SourceDrawer.svelte";

  let { patents, exclusivities, lang, asOf, drugId, ftoHref, allSources, onsource }: {
    patents: Patent[];
    exclusivities: Listing[];
    lang: "en" | "th";
    asOf: string;
    drugId: string;
    /** Empty when this drug has no prepared FTO page. */
    ftoHref: string;
    allSources: RichSource[];
    onsource: (event: Event, heading: string, entries: DrawerEntry[]) => void;
  } = $props();

  const S = {
    en: {
      patents: "US patents listed by FDA",
      patentsMeta: "Orange Book, latest date first",
      patent: "Patent",
      date: "Listed expiry date",
      paediatric: "With paediatric exclusivity: {d}",
      passed: "Date has passed",
      covers: "What the listing covers",
      substance: "Drug substance",
      product: "Drug product",
      use: "Method of use",
      delist: "FDA records a request to remove this listing",
      none: "Not stated",
      products: "US product",
      source: "Source",
      sourceFor: "Source for {what}",
      exclusivities: "US exclusivities listed by FDA",
      exclusivitiesMeta: "Separate from patents",
      type: "Exclusivity",
      ends: "Listed end date",
      note: "FDA publishes what each applicant submits and does not check it. The Orange Book leaves out process patents and most biological products, so a short list does not show that the way is clear.",
      fto: "Read the first independent claim of the unexpired patents on the FTO page",
      showAll: "Show all {n} rows",
      showFewer: "Show fewer",
      region: "{what}. Scroll sideways to read every column.",
    },
    th: {
      patents: "สิทธิบัตรสหรัฐฯ ที่ FDA ขึ้นบัญชีไว้",
      patentsMeta: "จาก Orange Book เรียงจากวันที่ไกลที่สุด",
      patent: "สิทธิบัตร",
      date: "วันสิ้นอายุตามบัญชี",
      paediatric: "รวมสิทธิผูกขาดจากการศึกษาในเด็ก: {d}",
      passed: "เลยวันที่นี้แล้ว",
      covers: "ขอบเขตที่ขึ้นบัญชี",
      substance: "ตัวยาสำคัญ",
      product: "ผลิตภัณฑ์ยา",
      use: "วิธีใช้",
      delist: "FDA บันทึกว่ามีคำขอถอนรายการนี้ออกจากบัญชี",
      none: "ไม่ได้ระบุ",
      products: "ผลิตภัณฑ์ในสหรัฐฯ",
      source: "แหล่งที่มา",
      sourceFor: "แหล่งที่มาของ {what}",
      exclusivities: "สิทธิผูกขาดตลาดสหรัฐฯ ที่ FDA ขึ้นบัญชีไว้",
      exclusivitiesMeta: "แยกจากสิทธิบัตร",
      type: "สิทธิผูกขาด",
      ends: "วันสิ้นสุดตามบัญชี",
      note: "FDA เผยแพร่ตามที่ผู้ยื่นคำขอแจ้งโดยไม่ได้ตรวจสอบ และ Orange Book ไม่รวมสิทธิบัตรกรรมวิธีผลิตกับชีววัตถุส่วนใหญ่ รายการที่สั้นจึงไม่ได้แปลว่าไม่มีสิทธิบัตรอื่นขวางอยู่",
      fto: "อ่านข้อถือสิทธิอิสระข้อแรกของสิทธิบัตรที่ยังไม่สิ้นอายุในหน้า FTO",
      showAll: "แสดงทั้งหมด {n} แถว",
      showFewer: "แสดงน้อยลง",
      region: "{what} เลื่อนไปทางข้างเพื่ออ่านทุกคอลัมน์",
    },
  };
  // FDA code prefixes. An unknown code is shown without a meaning.
  const CODES: Record<string, { en: string; th: string }> = {
    NCE: { en: "New chemical entity", th: "ตัวยาใหม่" },
    ODE: { en: "Orphan drug", th: "ยากำพร้า" },
    PED: { en: "Paediatric studies", th: "การศึกษาในเด็ก" },
    I: { en: "New indication", th: "ข้อบ่งใช้ใหม่" },
    M: { en: "Miscellaneous", th: "เรื่องอื่นตามที่ FDA กำหนด" },
    NPP: { en: "New patient population", th: "กลุ่มผู้ป่วยใหม่" },
    NP: { en: "New product", th: "ผลิตภัณฑ์ใหม่" },
    NS: { en: "New strength", th: "ความแรงใหม่" },
    NDF: { en: "New dosage form", th: "รูปแบบยาใหม่" },
    NC: { en: "New combination", th: "สูตรผสมใหม่" },
    D: { en: "New dosing schedule", th: "แผนการให้ยาใหม่" },
    GAIN: { en: "Qualified infectious disease product", th: "ยารักษาโรคติดเชื้อที่เข้าเกณฑ์" },
    RTO: { en: "Switch to over-the-counter", th: "เปลี่ยนเป็นยาที่ไม่ต้องใช้ใบสั่งแพทย์" },
  };
  const t = $derived(S[lang]);
  const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
  const day = (v: string) => (v ? formatDay(v, lang) : "-");
  const meaning = (code: string) => CODES[code.split(/[-*]/)[0]]?.[lang];

  const LONG = 12;
  const FEW = 8;
  let openFor = $state<Record<string, string>>({});
  const shown = <T,>(name: string, rows: T[]) => (rows.length <= LONG || openFor[name] === drugId ? rows : rows.slice(0, FEW));
  const entriesOf = (l: Listing): DrawerEntry[] => l.rows.map((r) => ({ label: productOf(r), sources: sourcesFor(r.sourceIds, allSources) }));
</script>

{#snippet dates(date: string)}
  {day(date)}{#if date && date < asOf}<span class="small block">{t.passed}</span>{/if}
{/snippet}
{#snippet lines(values: string[])}
  {#each values as value (value)}<span class="block" lang="en">{value}</span>{/each}
{/snippet}
{#snippet cite(l: Listing)}
  <button type="button" class="cite" aria-label={fill(t.sourceFor, { what: l.key })} onclick={(e) => onsource(e, l.key, entriesOf(l))}>{t.source}</button>
{/snippet}
{#snippet toggle(name: string, count: number)}
  {#if count > LONG}
    <p class="more-rows"><button type="button" class="btn btn-2" data-testid="{name}-toggle" aria-expanded={openFor[name] === drugId} onclick={() => (openFor[name] = openFor[name] === drugId ? "" : drugId)}>{openFor[name] === drugId ? t.showFewer : fill(t.showAll, { n: count })}</button></p>
  {/if}
{/snippet}

{#if patents.length}
  <section class="panel mt5" aria-labelledby="ul-pat-h">
    <div class="panel-head"><h2 id="ul-pat-h">{t.patents}</h2><span class="panel-meta">{t.patentsMeta}</span></div>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="twrap" tabindex="0" role="region" aria-label={fill(t.region, { what: t.patents })}>
      <table class="rows" data-testid="us-patents">
        <caption class="sr-only">{t.patents}</caption>
        <thead><tr><th scope="col">{t.patent}</th><th scope="col">{t.date}</th><th scope="col">{t.covers}</th><th scope="col">{t.products}</th><th scope="col">{t.source}</th></tr></thead>
        <tbody>
          {#each shown("us-patents", patents) as p (p.key)}
            <tr data-patent={p.key}>
              <td data-label={t.patent}><b class="hash number" lang="en">{p.key}</b></td>
              <td data-label={t.date}>{@render dates(p.baseDate || p.paediatricDate)}{#if p.paediatricDate}<span class="block">{fill(t.paediatric, { d: day(p.paediatricDate) })}</span>{/if}</td>
              <td data-label={t.covers}>
                {#if p.substance}<span class="block">{t.substance}</span>{/if}
                {#if p.product}<span class="block">{t.product}</span>{/if}
                {#if p.codes.length}<span class="block">{t.use}: <span lang="en">{p.codes.join(", ")}</span></span>{/if}
                {#if !p.substance && !p.product && !p.codes.length}{t.none}{/if}
                {#if p.delist}<span class="block warn">{t.delist}</span>{/if}
              </td>
              <td data-label={t.products}>{@render lines(p.products)}</td>
              <td data-label={t.source}>{@render cite(p)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    {@render toggle("us-patents", patents.length)}
    <div class="panel-body">
      <p class="note">{t.note}</p>
      {#if ftoHref}<p class="note"><a href={ftoHref}>{t.fto}</a></p>{/if}
    </div>
  </section>
{/if}

{#if exclusivities.length}
  <section class="panel mt5" aria-labelledby="ul-exc-h">
    <div class="panel-head"><h2 id="ul-exc-h">{t.exclusivities}</h2><span class="panel-meta">{t.exclusivitiesMeta}</span></div>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="twrap" tabindex="0" role="region" aria-label={fill(t.region, { what: t.exclusivities })}>
      <table class="rows" data-testid="us-exclusivities">
        <caption class="sr-only">{t.exclusivities}</caption>
        <thead><tr><th scope="col">{t.type}</th><th scope="col">{t.ends}</th><th scope="col">{t.products}</th><th scope="col">{t.source}</th></tr></thead>
        <tbody>
          {#each shown("us-exclusivities", exclusivities) as x (x.key + x.date)}
            <tr>
              <td data-label={t.type}>{#if meaning(x.key)}<span class="block">{meaning(x.key)}</span>{/if}<span class="hash" lang="en">{x.key}</span></td>
              <td data-label={t.ends}>{@render dates(x.date)}</td>
              <td data-label={t.products}>{@render lines(x.products)}</td>
              <td data-label={t.source}>{@render cite(x)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    {@render toggle("us-exclusivities", exclusivities.length)}
  </section>
{/if}

<style>
  .mt5 { margin-top: var(--s5); }
  .block { display: block; }
  .twrap { overflow-x: auto; }
  .twrap:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .rows, .rows th, .rows td, .rows .small { font-size: var(--t-md); }
  .rows td { min-width: 0; vertical-align: top; overflow-wrap: anywhere; }
  .rows .small { color: var(--muted); }
  .number { white-space: nowrap; }
  .warn { color: var(--amber); font-weight: 600; }
  .cite { white-space: nowrap; min-height: 32px; font-size: var(--t-md); }
  .more-rows { margin: 0; padding: var(--s3) var(--s4); }
  .note { margin: 0; font-size: var(--t-md); line-height: 1.55; color: var(--ink-2); max-width: 85ch; }
  .note + .note { margin-top: var(--s2); }
  @media (max-width: 640px) {
    .rows thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .rows, .rows tbody, .rows tr, .rows td { display: block; width: 100%; }
    .rows tr { border-bottom: 1px solid var(--line); padding: var(--s2) 0; }
    .rows td { border: 0; padding: 4px var(--s4); }
    .rows td::before { content: attr(data-label); display: block; font-size: var(--t-md); line-height: 1.45; font-weight: 700; color: var(--muted); }
  }
</style>
