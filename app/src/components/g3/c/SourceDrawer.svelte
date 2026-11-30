<script lang="ts" module>
  import type { SourceRef } from "../../../lib/g3/index.ts";

  /** Source fields the lane C reader may add beyond the interface. Every one is optional and shown only when present. */
  export interface RichSource extends SourceRef {
    issuer?: string;
    license?: string;
    termsUrl?: string;
    capturedAt?: string;
    retrievedAt?: string;
    publicDate?: string | null;
    digestScope?: string;
    coverageState?: string;
  }
  export interface DrawerEntry {
    label: string;
    sources: RichSource[];
  }

  /** Resolve the sources a row points at from the view's source list. Unknown IDs are skipped, never invented. */
  export function sourcesFor(ids: unknown, all: RichSource[]): RichSource[] {
    if (!Array.isArray(ids)) return [];
    const wanted = ids.filter((x): x is string => typeof x === "string");
    return wanted.flatMap((id) => all.filter((s) => s.sourceId === id));
  }
  export const isChembl = (s: RichSource) => /^chembl37\//.test(s.sourceId) || /^ChEMBL/i.test(s.edition);
  export const isOrangeBook = (s: RichSource) => /^fda-orange-book\//.test(s.sourceId);
</script>

<script lang="ts">
  import { formatDay } from "../../../lib/dates.ts";
  import ExtLink from "../../ExtLink.svelte";

  let { open, lang, heading, entries, trigger, onclose }: {
    open: boolean;
    lang: "en" | "th";
    heading: string;
    entries: DrawerEntry[];
    trigger: HTMLElement | null;
    onclose: () => void;
  } = $props();

  const CC_BY_SA = "https://creativecommons.org/licenses/by-sa/3.0/";
  const CHEMBL_TERMS = "https://www.ebi.ac.uk/chembl/downloads";

  const S = {
    en: {
      title: "Source",
      close: "Close",
      edition: "Edition",
      locator: "Locator",
      hash: "SHA-256",
      hashScope: "Digest covers",
      issuer: "Issuer",
      captured: "Captured",
      publicDate: "Published",
      link: "Official link",
      noLink: "No link recorded for this row.",
      rights: "Rights",
      rightsSynthetic: "Synthetic fixture row. No real publisher exists, so no licence applies and none is claimed.",
      rightsChembl: "ChEMBL, EMBL-EBI. Licence CC BY-SA 3.0. This is a separate adapted extract, so adaptations keep the same licence and the attribution notice.",
      rightsFda: "US FDA published facts. Attribute the US FDA. Fields supplied by applicants keep their listing provenance.",
      rightsFacts: "Public facts credited to the issuer shown. No source prose is stored here, only the locator and digest. Terms follow the lane notice.",
      rightsUnknown: "No licence or attribution is recorded on this row. Treat reuse terms as unverified.",
      licenceText: "Licence text",
      terms: "Source terms",
      coverage: "Coverage state",
      cov: {
        fixture: "Fixture (synthetic), not live coverage",
        official: "Captured from the official release, scoped sample",
        replay: "Pinned development replay, scoped",
        "CAPTURED-SCOPED": "Captured, scoped sample",
        "PENDING-EVENING": "PENDING-EVENING, not yet captured",
        NOT_RUN: "NOT_RUN",
      } as Record<string, string>,
      note: "A matching hash shows that the stored bytes are the bytes that were captured. It does not show that the source is complete or current.",
      none: "No source reference is attached to this row.",
      synthetic: "Synthetic fixture",
    },
    th: {
      title: "แหล่งข้อมูล",
      close: "ปิด",
      edition: "รุ่น",
      locator: "ตำแหน่งอ้างอิง",
      hash: "SHA-256",
      hashScope: "ค่าแฮชครอบคลุม",
      issuer: "ผู้เผยแพร่",
      captured: "เก็บข้อมูลเมื่อ",
      publicDate: "วันที่เผยแพร่",
      link: "ลิงก์ทางการ",
      noLink: "ไม่มีลิงก์ที่บันทึกไว้สำหรับแถวนี้",
      rights: "สิทธิ์การใช้",
      rightsSynthetic: "แถวตัวอย่างสมมติ ไม่มีผู้เผยแพร่จริง จึงไม่มีใบอนุญาตที่เกี่ยวข้องและไม่ได้อ้างว่ามี",
      rightsChembl: "ChEMBL โดย EMBL-EBI ใบอนุญาต CC BY-SA 3.0 ชุดนี้เป็นส่วนที่คัดมาและปรับแยกต่างหาก การดัดแปลงจึงต้องใช้ใบอนุญาตเดียวกันและคงการระบุที่มาไว้",
      rightsFda: "ข้อเท็จจริงที่ US FDA เผยแพร่ ให้ระบุที่มาว่า US FDA ฟิลด์ที่ผู้สมัครเป็นผู้ให้ข้อมูลยังคงที่มาตามรายการเดิม",
      rightsFacts: "ข้อเท็จจริงสาธารณะที่ให้เครดิตผู้เผยแพร่ตามที่แสดง ไม่ได้เก็บเนื้อความของแหล่งไว้ที่นี่ เก็บเพียงตำแหน่งอ้างอิงและค่าแฮช เงื่อนไขเป็นไปตามประกาศของสายงานนี้",
      rightsUnknown: "ไม่มีการบันทึกใบอนุญาตหรือการระบุที่มาไว้ในแถวนี้ ให้ถือว่าเงื่อนไขการนำไปใช้ซ้ำยังไม่ได้ตรวจสอบ",
      licenceText: "ข้อความใบอนุญาต",
      terms: "เงื่อนไขของแหล่งข้อมูล",
      coverage: "สถานะความครอบคลุม",
      cov: {
        fixture: "ข้อมูลตัวอย่างสมมติ ไม่ใช่ความครอบคลุมจริง",
        official: "เก็บจากรุ่นทางการ เฉพาะขอบเขตตัวอย่าง",
        replay: "ชุดย้อนรอยสำหรับพัฒนาที่ตรึงไว้ เฉพาะขอบเขตที่กำหนด",
        "CAPTURED-SCOPED": "เก็บข้อมูลแล้ว เฉพาะขอบเขตตัวอย่าง",
        "PENDING-EVENING": "PENDING-EVENING รอดำเนินการ ยังไม่ได้เก็บข้อมูล",
        NOT_RUN: "NOT_RUN ยังไม่ได้รัน",
      } as Record<string, string>,
      note: "ค่าแฮชที่ตรงกันแสดงว่าไบต์ที่เก็บไว้คือไบต์ที่เก็บมา ไม่ได้แสดงว่าแหล่งข้อมูลครบถ้วนหรือเป็นปัจจุบัน",
      none: "ไม่มีการแนบแหล่งอ้างอิงกับแถวนี้",
      synthetic: "ตัวอย่างสมมติ",
    },
  };
  const t = $derived(S[lang]);

  let closeButton: HTMLButtonElement | undefined = $state();
  $effect(() => {
    if (open) closeButton?.focus();
  });

  function close() {
    // Focus returns to the control that opened the drawer. The parent clears its trigger on close, so keep it here first.
    const back = trigger;
    onclose();
    queueMicrotask(() => {
      if (back && back.isConnected) back.focus();
    });
  }
  function onKey(event: KeyboardEvent) {
    if (event.key === "Escape" && open) {
      event.stopPropagation();
      close();
    }
  }
  const day = (v: string) => (/^\d{4}-\d{2}-\d{2}/.test(v) ? formatDay(v.slice(0, 10), lang) : v);
  // The reader does not project a coverage state yet, so a state it supplies wins and the rest is derived from what the row says about itself.
  const covText = (s: RichSource) => {
    if (s.coverageState) return t.cov[s.coverageState] ?? s.coverageState;
    if (s.synthetic) return t.cov.fixture;
    if (isChembl(s) || isOrangeBook(s)) return t.cov.official;
    return t.cov.replay;
  };
  const rightsText = (s: RichSource) =>
    s.license ?? (s.synthetic ? t.rightsSynthetic : isChembl(s) ? t.rightsChembl : isOrangeBook(s) ? t.rightsFda : s.issuer ? t.rightsFacts : t.rightsUnknown);
</script>

<svelte:window onkeydown={onKey} />

<aside class="drawer g3c-drawer" class:open aria-hidden={!open} aria-labelledby="g3c-drawer-h" data-testid="g3c-drawer">
  <header>
    <h2 id="g3c-drawer-h">{t.title}</h2>
    <button type="button" class="btn btn-2 btn-sm" bind:this={closeButton} onclick={close} tabindex={open ? 0 : -1}>
      <svg class="icon" aria-hidden="true"><use href="#i-close" /></svg>{t.close}
    </button>
  </header>
  {#if open}
    <div class="body">
      <p class="what">{heading}</p>
      {#each entries as entry, i (i)}
        <section class="entry" aria-label={entry.label}>
          {#if entries.length > 1}<h3>{entry.label}</h3>{/if}
          {#if entry.sources.length === 0}
            <p class="small">{t.none}</p>
          {:else}
            {#each entry.sources as s, j (j)}
              <dl>
                <dt>{t.title}</dt><dd lang="en">{s.sourceId}{#if s.synthetic}<span class="tag tag-model syn">{t.synthetic}</span>{/if}</dd>
                <dt>{t.edition}</dt><dd lang="en">{s.edition}</dd>
                <dt>{t.locator}</dt><dd class="hash" lang="en">{s.locator}</dd>
                <dt>{t.hash}</dt><dd class="hash">{s.sha256}</dd>
                {#if s.digestScope}<dt>{t.hashScope}</dt><dd lang="en">{s.digestScope}</dd>{/if}
                {#if s.issuer}<dt>{t.issuer}</dt><dd lang="en">{s.issuer}</dd>{/if}
                {#if s.publicDate}<dt>{t.publicDate}</dt><dd>{day(s.publicDate)}</dd>{/if}
                {#if s.capturedAt ?? s.retrievedAt}<dt>{t.captured}</dt><dd>{day((s.capturedAt ?? s.retrievedAt)!)}</dd>{/if}
                <dt>{t.coverage}</dt><dd>{covText(s)}</dd>
                <dt>{t.link}</dt>
                <dd>{#if s.url}<ExtLink href={s.url}>{s.url.replace(/^https:\/\//, "")}</ExtLink>{:else}{t.noLink}{/if}</dd>
                <dt>{t.rights}</dt>
                <dd>
                  {rightsText(s)}
                  {#if isChembl(s) && !s.license}
                    <span class="links"><ExtLink href={CC_BY_SA}>{t.licenceText}</ExtLink> <ExtLink href={s.termsUrl ?? CHEMBL_TERMS}>{t.terms}</ExtLink></span>
                  {:else if s.license && s.termsUrl}
                    (<ExtLink href={s.termsUrl}>{t.terms}</ExtLink>)
                  {/if}
                </dd>
              </dl>
            {/each}
          {/if}
        </section>
      {/each}
      <p class="small mt">{t.note}</p>
    </div>
  {/if}
</aside>

<style>
  .what { font-weight: 700; color: var(--head); font-size: var(--t-sm); overflow-wrap: anywhere; margin-bottom: var(--s3); }
  .entry { display: grid; gap: var(--s3); padding-bottom: var(--s3); }
  .entry + .entry { border-top: 1px solid var(--line); padding-top: var(--s3); }
  .entry dl + dl { border-top: 1px dashed var(--line); padding-top: var(--s3); margin-top: var(--s2); }
  h3 { font-size: var(--t-sm); color: var(--head); overflow-wrap: anywhere; }
  .syn { margin-left: var(--s2); }
  .links { display: flex; flex-wrap: wrap; gap: 2px var(--s3); margin-top: 4px; }
  :global(html[lang="th"]) .g3c-drawer dd, :global(html[lang="th"]) .g3c-drawer dt { line-height: 1.6; }
</style>
