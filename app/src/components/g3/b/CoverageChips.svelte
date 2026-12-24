<script lang="ts" module>
  import { sourceName } from "../../../lib/sourceNames.ts";
  import type { RichSource } from "./SourceDrawer.svelte";

  const LABELS = {
    en: {
      "CAPTURED-SCOPED": "Captured, scoped sample",
      "PENDING-EVENING": "Pending, not yet captured",
      NOT_RUN: "Not run (fixture only)",
      "SOURCE-UNAVAILABLE": "Source unavailable, no value shown",
    } as Record<string, string>,
    th: {
      "CAPTURED-SCOPED": "เก็บข้อมูลแล้ว เฉพาะขอบเขตตัวอย่าง",
      "PENDING-EVENING": "รอดำเนินการ ยังไม่ได้เก็บข้อมูล",
      NOT_RUN: "ยังไม่ได้รัน (เฉพาะข้อมูลตัวอย่าง)",
      "SOURCE-UNAVAILABLE": "แหล่งข้อมูลไม่พร้อมใช้งาน ไม่แสดงค่า",
    } as Record<string, string>,
  };
  const ORDER = ["CAPTURED-SCOPED", "PENDING-EVENING", "NOT_RUN", "SOURCE-UNAVAILABLE"];

  /** Reader values may arrive in any case or as `unavailable`. Unknown values are shown as received. */
  export function coverageKey(source: RichSource): string | null {
    const raw = source.coverageState;
    if (!raw) return null;
    const up = raw.toUpperCase().replace(/_/g, "-");
    if (up === "UNAVAILABLE" || up === "SOURCE-UNAVAILABLE") return "SOURCE-UNAVAILABLE";
    if (up === "NOT-RUN") return "NOT_RUN";
    return ORDER.includes(up) || up in LABELS.en ? up : raw;
  }

  export function coverageLabel(lang: "en" | "th", source: RichSource): string {
    const key = coverageKey(source);
    return key ? (LABELS[lang][key] ?? key) : "";
  }

  /** Unique sources across the view and its rows. */
  export function allSources(view: { sources: RichSource[]; rows: { sourceRefs?: unknown }[] } | null): RichSource[] {
    if (!view) return [];
    const seen = new Map<string, RichSource>();
    const add = (s: RichSource) => seen.set(`${s.sourceId}|${s.edition}|${s.sha256}`, { ...seen.get(`${s.sourceId}|${s.edition}|${s.sha256}`), ...s });
    for (const s of view.sources) add(s);
    for (const row of view.rows) if (Array.isArray(row.sourceRefs)) for (const s of row.sourceRefs as RichSource[]) add(s);
    return [...seen.values()];
  }
</script>

<script lang="ts">
  let { sources, lang }: { sources: RichSource[]; lang: "en" | "th" } = $props();

  const T = {
    en: { title: "Coverage by source", none: "No coverage state was reported for these sources.", source: "source", sources: "sources" },
    th: { title: "ความครอบคลุมตามแหล่งข้อมูล", none: "ตัวอ่านข้อมูลไม่ได้รายงานสถานะความครอบคลุมของแหล่งข้อมูลเหล่านี้", source: "แหล่ง", sources: "แหล่ง" },
  };
  const t = $derived(T[lang]);

  const groups = $derived.by(() => {
    const map = new Map<string, string[]>();
    for (const s of sources) {
      const key = coverageKey(s);
      if (!key) continue;
      const names = map.get(key) ?? [];
      const name = sourceName(s);
      // Several files can come from one publisher, so the publisher is named once.
      map.set(key, names.includes(name) ? names : [...names, name]);
    }
    return [...map.entries()].sort((a, b) => (ORDER.indexOf(a[0]) + 1 || 99) - (ORDER.indexOf(b[0]) + 1 || 99));
  });
</script>

<div class="cov" data-testid="coverage-by-source" role="group" aria-label={t.title}>
  <span class="small lab">{t.title}</span>
  {#if groups.length === 0}
    <span class="small">{t.none}</span>
  {:else}
    <ul class="plainlist">
      {#each groups as [key, names] (key)}
        <li data-coverage={key}>
          <span class="chip" class:chip-gap={key !== "CAPTURED-SCOPED"}>{LABELS[lang][key] ?? key}</span>
          <span class="small">{names.length} {names.length === 1 ? t.source : t.sources}: <span lang="en" class="ids">{names.join(", ")}</span></span>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .cov { display: grid; gap: var(--s2); margin-top: var(--s3); }
  .lab { font-weight: 700; color: var(--head); }
  ul { display: grid; gap: var(--s2); }
  li { display: flex; flex-wrap: wrap; gap: var(--s2); align-items: center; min-width: 0; }
  .ids { overflow-wrap: anywhere; }
  :global(html[lang="th"]) li { line-height: 1.6; }
</style>
