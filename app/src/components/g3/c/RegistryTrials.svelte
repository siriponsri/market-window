<script lang="ts" module>
  import type { ProjectedRow } from "../../../lib/g3/index.ts";

  /** Rows that carry registry facts as fields. The fictional trial keeps its own table. */
  export const isRegistered = (row: ProjectedRow) =>
    row.kind === "trial" && row.synthetic !== true && (typeof row.registry === "object" || typeof row.design === "object");
</script>

<script lang="ts">
  import { formatDay, type Lang } from "../../../lib/dates.ts";
  import ExtLink from "../../ExtLink.svelte";

  let { trials, lang, onsource }: {
    trials: ProjectedRow[]; lang: Lang; onsource: (event: Event, label: string, row: ProjectedRow) => void;
  } = $props();

  const S = {
    en: {
      title: "Registered studies", meta: "Facts from ClinicalTrials.gov",
      be: "Bioequivalence and bioavailability studies", phase3: "Phase 3 studies", other: "Studies captured for this drug",
      latest: "Showing the latest {k} of {n} by start date.", all: "Studies listed: {n}.",
      processed: "Registry data processed on {d}.",
      rule: "The list holds interventional studies that name this drug, by its exact name, as an intervention. Studies registered under another name, combination products and other registries are left out, so a study missing here may still exist.",
      changed: "The facts are shortened and carry no efficacy result. Open the registry record for the current version.",
      study: "Study", design: "Design", people: "Participants", about: "Condition and sponsor", state: "Status and results", source: "Source",
      starts: "Start: {d}", updated: "Record updated: {d}", planned: "{n} participants", unknown: "Not recorded",
      healthy: "Healthy volunteers accepted", patients: "No healthy volunteers",
      ageRange: "Age {a} to {b}", ageFrom: "Age {a} or older", ageTo: "Age up to {b}",
      posted: "Results posted at the registry", noResults: "No posted results", resultsUnknown: "Results not recorded",
      sourceFor: "Source for {what}", region: "{what}. Scroll sideways to read every column.",
    },
    th: {
      title: "การศึกษาที่ขึ้นทะเบียน", meta: "ข้อเท็จจริงจาก ClinicalTrials.gov",
      be: "การศึกษาชีวสมมูลและชีวปริมาณออกฤทธิ์", phase3: "การศึกษาระยะที่ 3", other: "การศึกษาที่เก็บไว้ของยานี้",
      latest: "แสดง {k} รายการล่าสุดจากทั้งหมด {n} รายการ เรียงตามวันเริ่มการศึกษา", all: "แสดงทั้งหมด {n} รายการ",
      processed: "ทะเบียนประมวลผลข้อมูลเมื่อวันที่ {d}",
      rule: "รายการนี้มีเฉพาะการศึกษาเชิงทดลองที่ระบุชื่อยานี้ตรงตัวเป็นสิ่งที่ให้ในการศึกษา ไม่รวมการศึกษาที่ใช้ชื่ออื่น ยาสูตรผสม และทะเบียนอื่น การศึกษาที่ไม่พบในหน้านี้จึงอาจมีอยู่จริง",
      changed: "ข้อเท็จจริงถูกย่อและไม่มีผลด้านประสิทธิผล โปรดเปิดระเบียนต้นทางเพื่อดูข้อมูลล่าสุด",
      study: "การศึกษา", design: "รูปแบบการศึกษา", people: "ผู้เข้าร่วม", about: "โรคและผู้สนับสนุน", state: "สถานะและผลการศึกษา", source: "แหล่งที่มา",
      starts: "เริ่ม {d}", updated: "ปรับปรุงระเบียน {d}", planned: "{n} คน", unknown: "ไม่ได้บันทึก",
      healthy: "รับอาสาสมัครสุขภาพดี", patients: "ไม่รับอาสาสมัครสุขภาพดี",
      ageRange: "อายุ {a} ถึง {b}", ageFrom: "อายุ {a} ขึ้นไป", ageTo: "อายุไม่เกิน {b}",
      posted: "มีผลเผยแพร่ในทะเบียน", noResults: "ไม่มีผลที่เผยแพร่", resultsUnknown: "ไม่ได้บันทึกว่ามีผลเผยแพร่หรือไม่",
      sourceFor: "แหล่งที่มาของ {what}", region: "{what} เลื่อนไปทางข้างเพื่ออ่านทุกคอลัมน์",
    },
  };
  // Registry codes in both languages. A code that is not listed here is shown as registered.
  const CODES: Record<string, Record<string, [en: string, th: string]>> = {
    status: {
      COMPLETED: ["Completed", "เสร็จสิ้น"], RECRUITING: ["Recruiting", "กำลังรับผู้เข้าร่วม"],
      ACTIVE_NOT_RECRUITING: ["Active, not recruiting", "ดำเนินการอยู่ ไม่รับผู้เข้าร่วมเพิ่ม"],
      NOT_YET_RECRUITING: ["Not yet recruiting", "ยังไม่เปิดรับผู้เข้าร่วม"],
      ENROLLING_BY_INVITATION: ["Enrolling by invitation", "รับผู้เข้าร่วมตามคำเชิญ"],
      TERMINATED: ["Terminated", "ยุติก่อนกำหนด"], WITHDRAWN: ["Withdrawn", "ถอนก่อนเริ่ม"],
      SUSPENDED: ["Suspended", "ระงับชั่วคราว"], UNKNOWN: ["Status not verified recently", "ไม่ได้ยืนยันสถานะในช่วงหลัง"],
    },
    phase: {
      EARLY_PHASE1: ["Early Phase 1", "ระยะที่ 1 ตอนต้น"], PHASE1: ["Phase 1", "ระยะที่ 1"], PHASE2: ["Phase 2", "ระยะที่ 2"],
      PHASE3: ["Phase 3", "ระยะที่ 3"], PHASE4: ["Phase 4", "ระยะที่ 4"], NA: ["Phase does not apply", "ไม่แบ่งระยะ"],
    },
    allocation: { RANDOMIZED: ["randomised", "สุ่ม"], NON_RANDOMIZED: ["not randomised", "ไม่สุ่ม"], NA: ["", ""] },
    model: {
      SINGLE_GROUP: ["single group", "กลุ่มเดียว"], PARALLEL: ["parallel groups", "กลุ่มขนาน"],
      CROSSOVER: ["crossover", "ไขว้กลุ่ม"], SEQUENTIAL: ["sequential", "ตามลำดับ"], FACTORIAL: ["factorial", "แฟกทอเรียล"],
    },
    masking: {
      NONE: ["open label", "ไม่ปกปิด"], SINGLE: ["single masked", "ปกปิดฝ่ายเดียว"], DOUBLE: ["double masked", "ปกปิดสองฝ่าย"],
      TRIPLE: ["triple masked", "ปกปิดสามฝ่าย"], QUADRUPLE: ["quadruple masked", "ปกปิดสี่ฝ่าย"],
    },
    sex: { ALL: ["All sexes", "ทุกเพศ"], MALE: ["Male", "เพศชาย"], FEMALE: ["Female", "เพศหญิง"] },
    sponsorClass: {
      INDUSTRY: ["Industry sponsor", "ผู้สนับสนุนจากภาคอุตสาหกรรม"], NIH: ["US National Institutes of Health", "สถาบันสุขภาพแห่งชาติสหรัฐฯ"],
      FED: ["US federal agency", "หน่วยงานรัฐบาลกลางสหรัฐฯ"], OTHER_GOV: ["Government agency", "หน่วยงานรัฐ"],
      NETWORK: ["Research network", "เครือข่ายวิจัย"], OTHER: ["Academic or other sponsor", "สถาบันการศึกษาหรือผู้สนับสนุนอื่น"],
    },
  };
  const AGE_UNITS: Record<string, string> = { Year: "ปี", Month: "เดือน", Week: "สัปดาห์", Day: "วัน", Hour: "ชั่วโมง", Minute: "นาที" };

  const t = $derived(S[lang]);
  const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
  const code = (set: string, value: unknown) =>
    typeof value === "string" ? (CODES[set][value]?.[lang === "th" ? 1 : 0] ?? value) : "";
  const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  const count = (value: number) => value.toLocaleString("en-US");
  /** The registry may give a month without a day. */
  const day = (value: string) => (/^\d{4}-\d{2}$/.test(value) ? formatDay(value + "-01", lang).replace(/^1 /, "") : formatDay(value.slice(0, 10), lang));
  const age = (value: string) => (lang === "th" ? value.replace(/([A-Z][a-z]+?)s?$/, (_, unit: string) => AGE_UNITS[unit] ?? unit) : value.toLowerCase());

  interface Facts {
    start?: string; updated?: string; status?: string; phase?: string[]; allocation?: string; model?: string; masking?: string;
    enrollment?: number; minAge?: string; maxAge?: string; sex?: string; healthy?: boolean; conditions?: string[];
    sponsorClass?: string; sponsor?: string;
  }
  function factsOf(row: ProjectedRow): Facts {
    if (typeof row.registry === "object" && row.registry) return row.registry as Facts;
    const design = row.design as Record<string, unknown>;
    const population = (row.population ?? {}) as Record<string, unknown>;
    return {
      ...design, ...population, model: design.interventionModel, healthy: population.healthyVolunteers,
      updated: row.lastUpdate, sponsorClass: row.sponsorClass, sponsor: row.sponsor,
    } as Facts;
  }
  const designOf = (f: Facts) =>
    capital([code("allocation", f.allocation), code("model", f.model), code("masking", f.masking)].filter(Boolean).join(", "));
  const ageOf = (f: Facts) =>
    f.minAge && f.maxAge ? fill(t.ageRange, { a: age(f.minAge), b: age(f.maxAge) })
      : f.minAge ? fill(t.ageFrom, { a: age(f.minAge) }) : f.maxAge ? fill(t.ageTo, { b: age(f.maxAge) }) : "";

  const groups = $derived((["be", "phase3", "other"] as const).flatMap((key) => {
    const items = trials.filter((row) => (row.group ?? "other") === key);
    return items.length ? [{ key, items, total: Number(items[0].groupTotal ?? items.length) }] : [];
  }));
  const processed = $derived(trials.map((row) => row.processed).find((value) => typeof value === "string") as string | undefined);
</script>

<section class="panel mt5" aria-labelledby="sc-reg-h" data-testid="registered-studies">
  <div class="panel-head"><h2 id="sc-reg-h">{t.title}</h2><span class="panel-meta">{t.meta}</span></div>
  <div class="panel-body">
    {#if processed}<p class="note" data-testid="registry-processed"><b>{fill(t.processed, { d: day(processed) })}</b></p>{/if}
    <p class="note">{t.rule}</p>
    <p class="note">{t.changed}</p>
  </div>
  {#each groups as group (group.key)}
    <div class="group" data-group={group.key}>
      <h3>{t[group.key]}</h3>
      <p class="note" data-testid="study-count">{fill(group.total > group.items.length ? t.latest : t.all, { k: group.items.length, n: count(group.total) })}</p>
    </div>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="twrap" tabindex="0" role="region" aria-label={fill(t.region, { what: t[group.key] })}>
      <table class="rows" data-testid="study-table">
        <caption class="sr-only">{t[group.key]}</caption>
        <thead><tr>
          <th scope="col">{t.study}</th><th scope="col">{t.design}</th><th scope="col">{t.people}</th>
          <th scope="col">{t.about}</th><th scope="col">{t.state}</th><th scope="col">{t.source}</th>
        </tr></thead>
        <tbody>
          {#each group.items as row (row.id)}
            {@const f = factsOf(row)}
            <tr data-row={row.id}>
              <td data-label={t.study}>
                <span lang="en"><ExtLink href={`https://clinicaltrials.gov/study/${row.id}`}>{row.id}</ExtLink></span>
                {#if f.start}<span class="block">{fill(t.starts, { d: day(f.start) })}</span>{/if}
                {#if f.updated}<span class="block muted">{fill(t.updated, { d: day(f.updated) })}</span>{/if}
              </td>
              <td data-label={t.design}>
                <span class="block">{f.phase?.map((item) => code("phase", item)).join(" / ") || t.unknown}</span>
                {#if designOf(f)}<span class="block">{designOf(f)}</span>{/if}
              </td>
              <td data-label={t.people}>
                <span class="block">{f.enrollment == null ? t.unknown : fill(t.planned, { n: count(f.enrollment) })}</span>
                {#if ageOf(f)}<span class="block">{ageOf(f)}</span>{/if}
                {#if f.sex}<span class="block">{code("sex", f.sex)}</span>{/if}
                {#if f.healthy != null}<span class="block">{f.healthy ? t.healthy : t.patients}</span>{/if}
              </td>
              <td data-label={t.about}>
                {#each f.conditions ?? [] as condition (condition)}<span class="block" lang="en">{condition}</span>{/each}
                {#if f.sponsor}<span class="block" lang="en">{f.sponsor}</span>{/if}
                <span class="block muted">{code("sponsorClass", f.sponsorClass) || t.unknown}</span>
              </td>
              <td data-label={t.state}>
                {#if f.status}<span class="block">{code("status", f.status)}</span>{/if}
                <span class="block muted">{row.hasResults === true ? t.posted : row.hasResults === false ? t.noResults : t.resultsUnknown}</span>
              </td>
              <td data-label={t.source}>
                <button type="button" class="cite" aria-label={fill(t.sourceFor, { what: row.id })} onclick={(event) => onsource(event, row.id, row)}>{t.source}</button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/each}
</section>

<style>
  .mt5 { margin-top: var(--s5); }
  .block { display: block; }
  .muted { color: var(--muted); }
  .note { margin: 0; font-size: var(--t-md); line-height: 1.55; color: var(--ink-2); max-width: 85ch; }
  .note + .note { margin-top: var(--s2); }
  .group { padding: var(--s3) var(--s4); border-top: 1px solid var(--line); }
  .group h3 { font-size: var(--t-lg); color: var(--head); margin: 0 0 var(--s1); }
  .twrap { overflow-x: auto; }
  .twrap:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .rows, .rows th, .rows td { font-size: var(--t-md); }
  .rows td { min-width: 0; vertical-align: top; overflow-wrap: anywhere; }
  .rows td:first-child { white-space: nowrap; }
  .cite { white-space: nowrap; min-height: 32px; font-size: var(--t-md); }
  @media (max-width: 640px) {
    .rows thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .rows, .rows tbody, .rows tr, .rows td { display: block; width: 100%; }
    .rows tr { border-bottom: 1px solid var(--line); padding: var(--s2) 0; }
    .rows td { border: 0; padding: 4px var(--s4); }
    .rows td:first-child { white-space: normal; }
    .rows td::before { content: attr(data-label); display: block; font-size: var(--t-md); line-height: 1.45; font-weight: 700; color: var(--muted); }
  }
</style>
