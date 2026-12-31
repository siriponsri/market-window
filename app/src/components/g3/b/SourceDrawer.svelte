<script lang="ts" module>
  import { sourceLabel } from "../../../lib/sourceNames.ts";
  import type { SourceRef } from "../../../lib/g3/index.ts";

  /** Source fields the readers may add beyond the interface. Every one is optional and shown only when present. */
  export interface RichSource extends SourceRef {
    issuer?: string;
    license?: string;
    termsUrl?: string;
    capturedAt?: string;
    coverageState?: string;
  }
  export interface DrawerEntry {
    label: string;
    sources: RichSource[];
  }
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
      sourceId: "Source ID",
      hash: "SHA-256",
      issuer: "Issuer",
      captured: "Captured",
      link: "Official link",
      noLink: "No link recorded for this row.",
      rights: "Rights",
      rightsSynthetic: "Synthetic fixture row. No real publisher exists, so no licence applies and none is claimed.",
      rightsUnknown: "No licence or attribution is recorded on this row. Treat reuse terms as unverified.",
      coverage: "Coverage state",
      cov: { fixture: "Fixture (synthetic), not live coverage", "CAPTURED-SCOPED": "Captured, scoped sample", "PENDING-EVENING": "Pending, not yet captured", NOT_RUN: "Not run", "SOURCE-UNAVAILABLE": "Source unavailable, no value shown", "source-unavailable": "Source unavailable, no value shown", unavailable: "Source unavailable, no value shown" } as Record<string, string>,
      note: "A matching hash shows that the stored bytes are the bytes that were captured. It does not show that the source is complete or current.",
      none: "No source reference is attached to this row.",
      synthetic: "Synthetic fixture",
    },
    th: {
      title: "แหล่งข้อมูล",
      close: "ปิด",
      edition: "รุ่น",
      locator: "ตำแหน่งอ้างอิง",
      sourceId: "รหัสแหล่งข้อมูล",
      hash: "SHA-256",
      issuer: "ผู้เผยแพร่",
      captured: "เก็บข้อมูลเมื่อ",
      link: "ลิงก์ทางการ",
      noLink: "ไม่มีลิงก์ที่บันทึกไว้สำหรับแถวนี้",
      rights: "สิทธิ์การใช้",
      rightsSynthetic: "แถวตัวอย่างสมมติ ไม่มีผู้เผยแพร่จริง จึงไม่มีใบอนุญาตที่เกี่ยวข้องและไม่ได้อ้างว่ามี",
      rightsUnknown: "ไม่มีการบันทึกใบอนุญาตหรือการระบุที่มาไว้ในแถวนี้ ให้ถือว่าเงื่อนไขการนำไปใช้ซ้ำยังไม่ได้ตรวจสอบ",
      coverage: "สถานะความครอบคลุม",
      cov: { fixture: "ข้อมูลตัวอย่างสมมติ ไม่ใช่ความครอบคลุมจริง", "CAPTURED-SCOPED": "เก็บข้อมูลแล้ว เฉพาะขอบเขตตัวอย่าง", "PENDING-EVENING": "รอดำเนินการ ยังไม่ได้เก็บข้อมูล", NOT_RUN: "ยังไม่ได้รัน", "SOURCE-UNAVAILABLE": "แหล่งข้อมูลไม่พร้อมใช้งาน ไม่แสดงค่า", "source-unavailable": "แหล่งข้อมูลไม่พร้อมใช้งาน ไม่แสดงค่า", unavailable: "แหล่งข้อมูลไม่พร้อมใช้งาน ไม่แสดงค่า" } as Record<string, string>,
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
  const covText = (s: RichSource) => (s.coverageState ? (t.cov[s.coverageState] ?? s.coverageState) : s.synthetic ? t.cov.fixture : null);
</script>

<svelte:window onkeydown={onKey} />

<aside class="drawer g3b-drawer" class:open inert={!open} aria-hidden={!open} aria-labelledby="g3b-drawer-h" data-testid="g3b-drawer">
  <header>
    <h2 id="g3b-drawer-h">{t.title}</h2>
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
                <dt>{t.title}</dt><dd lang="en">{sourceLabel(s)}{#if s.synthetic}<span class="tag tag-model syn">{t.synthetic}</span>{/if}</dd>
                <dt>{t.sourceId}</dt><dd class="hash" lang="en">{s.sourceId}</dd>
                <dt>{t.edition}</dt><dd lang="en">{s.edition}</dd>
                <dt>{t.locator}</dt><dd class="hash" lang="en">{s.locator}</dd>
                <dt>{t.hash}</dt><dd class="hash">{s.sha256}</dd>
                {#if s.issuer}<dt>{t.issuer}</dt><dd lang="en">{s.issuer}</dd>{/if}
                {#if s.capturedAt}<dt>{t.captured}</dt><dd>{day(s.capturedAt)}</dd>{/if}
                {#if covText(s)}<dt>{t.coverage}</dt><dd>{covText(s)}</dd>{/if}
                <dt>{t.link}</dt>
                <dd>{#if s.url}<ExtLink href={s.url}>{s.url.replace(/^https:\/\//, "")}</ExtLink>{:else}{t.noLink}{/if}</dd>
                <dt>{t.rights}</dt>
                <dd>{s.license ?? (s.synthetic ? t.rightsSynthetic : t.rightsUnknown)}{#if s.license && s.termsUrl} (<ExtLink href={s.termsUrl}>{t.link}</ExtLink>){/if}</dd>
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
  :global(html[lang="th"]) .g3b-drawer dd, :global(html[lang="th"]) .g3b-drawer dt { line-height: 1.6; }
</style>
