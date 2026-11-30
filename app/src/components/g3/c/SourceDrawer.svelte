<script lang="ts" module>
  import type { SourceRef } from "../../../lib/g3/index.ts";

  /** Source fields the lane C reader may add beyond the interface. Every one is optional and shown only when present. */
  export interface RichSource extends SourceRef {
    issuer?: string;
    /** Reader projection. A null value means the reader could not verify the rights or terms. */
    license?: string | null;
    termsUrl?: string | null;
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
      rightsUnknown: "The reader records no verified licence for this source. Treat reuse terms as unverified.",
      licenceLabel: "Licence",
      terms: "Source terms",
      coverage: "Coverage state",
      covNone: "The reader reported no coverage state for this source.",
      cov: {
        "CAPTURED-SCOPED": "Captured, scoped sample",
        "PENDING-EVENING": "Pending, not yet captured",
        NOT_RUN: "Not run (fixture only)",
        "SOURCE-UNAVAILABLE": "Source unavailable, no value shown",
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
      rightsUnknown: "ตัวอ่านข้อมูลไม่มีใบอนุญาตที่ตรวจสอบแล้วสำหรับแหล่งนี้ ให้ถือว่าเงื่อนไขการนำไปใช้ซ้ำยังไม่ได้ตรวจสอบ",
      licenceLabel: "ใบอนุญาต",
      terms: "เงื่อนไขของแหล่งข้อมูล",
      coverage: "สถานะความครอบคลุม",
      covNone: "ตัวอ่านข้อมูลไม่ได้รายงานสถานะความครอบคลุมของแหล่งนี้",
      cov: {
        "CAPTURED-SCOPED": "เก็บข้อมูลแล้ว เฉพาะขอบเขตตัวอย่าง",
        "PENDING-EVENING": "รอดำเนินการ ยังไม่ได้เก็บข้อมูล",
        NOT_RUN: "ยังไม่ได้รัน (เฉพาะข้อมูลตัวอย่าง)",
        "SOURCE-UNAVAILABLE": "แหล่งข้อมูลไม่พร้อมใช้งาน ไม่แสดงค่า",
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
  // Coverage and rights come from the reader. A missing value is said to be missing, never guessed from the source ID.
  const covKey = (s: RichSource) => {
    const up = (s.coverageState ?? "").toUpperCase().replace(/_/g, "-");
    return up === "UNAVAILABLE" ? "SOURCE-UNAVAILABLE" : up === "NOT-RUN" ? "NOT_RUN" : up;
  };
  const covText = (s: RichSource) => (s.coverageState ? (t.cov[covKey(s)] ?? s.coverageState) : t.covNone);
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
                  {#if s.license}
                    <span data-testid="source-license">{t.licenceLabel}: <span lang="en">{s.license}</span></span>
                  {:else if s.synthetic}
                    {t.rightsSynthetic}
                  {:else}
                    {t.rightsUnknown}
                  {/if}
                  {#if s.termsUrl}<span class="links"><ExtLink href={s.termsUrl}>{t.terms}</ExtLink></span>{/if}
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
