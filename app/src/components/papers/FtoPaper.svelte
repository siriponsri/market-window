<script lang="ts">
  import { ftoSections, groupTasks, recorded, type PaperForm } from "../../lib/papers/model.ts";
  import { featureName, ftoWord, taskName } from "../../lib/papers/words.ts";
  import { sourceLabel } from "../../lib/sourceNames.ts";
  import { formatDay } from "../../lib/dates.ts";
  import { ui } from "../../lib/state.svelte.ts";
  import type { ModuleView, ProjectedRow } from "../../lib/g3/index.ts";
  import type { PaperStrings } from "../../lib/strings/papers.ts";

  let { view, form, t }: { view: ModuleView; form: PaperForm; t: PaperStrings } = $props();
  const sections = $derived(ftoSections(view.rows));
  const territories = $derived([...new Set(view.rows.map(row => word(row.territory)))]);
  const tasks = $derived(groupTasks(view.openTasks, view.rows));
  const val = (value: unknown) => recorded(value, t.missing);
  const word = (value: unknown) => ftoWord(value, ui.lang, t.missing);
  const day = (value: unknown) => typeof value === "string" && value ? formatDay(value, ui.lang) : t.missing;

  function instant(value: unknown) {
    if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return t.missing;
    return new Intl.DateTimeFormat(ui.lang === "th" ? "th-TH" : "en-GB", {
      dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
    }).format(new Date(value)) + " UTC";
  }

  interface Signoff { byName?: string; on?: string; question?: string; recipient?: string; gaps?: string }

  /** The status already says why a row is unusable, except for a written reason or another route. */
  function reason(row: ProjectedRow) {
    if (row.flagReason) return val(row.flagReason);
    return row.kind === "scopeCheck" && row.evidenceRoute !== row.route ? t.mismatch : "";
  }

  /** Labelled facts of one row. Facts the row does not have are left out. */
  function facts(row: ProjectedRow): [string, string][] {
    const signed = row.signoff as Signoff | null | undefined;
    const status = row.reviewStatus;
    const list: [string, string][] = [];
    if (row.parentClaimNumber) list.push([t.parent, val(row.parentClaimNumber)]);
    list.push([t.datedStatus, word(row.datedStatus) + ", " + day(row.statusDate)]);
    if (reason(row)) list.push([t.reason, reason(row)]);
    if (status === "flagged") list.push([t.flaggedBy, val(row.flaggedByName) + ", " + instant(row.flaggedOn)]);
    if (status === "verified" || status === "locked") list.push([t.verifiedBy, val(row.verifiedByName) + ", " + instant(row.verifiedOn)]);
    if (status === "locked") list.push([t.lockedBy, val(row.lockedByName) + ", " + instant(row.lockedOn)]);
    if (signed) {
      list.push(
        [t.signedBy, val(signed.byName) + ", " + instant(signed.on)],
        [t.question, val(signed.question)],
        [t.recipient, val(signed.recipient)],
        [t.gaps, val(signed.gaps)],
      );
    }
    return list;
  }
</script>

<dl class="record">
  <dt>{t.decision}</dt><dd>{val(form.decision)}</dd>
  <dt>{t.role}</dt><dd>{val(form.role)}</dd>
  <dt>{t.territory}</dt><dd>{val(territories.join(", "))}</dd>
</dl>
<p class="note">{t.notice}</p>
<section>
  <h3>{t.counts}</h3>
  {#if view.rows.length}
    <table class="narrow">
      <thead><tr><th>{t.state}</th><th class="num">{t.rows}</th></tr></thead>
      <tbody>
        {#each Object.entries(sections.counts) as [status, count]}
          <tr><td>{word(status)}</td><td class="num">{count.toLocaleString(ui.lang)}</td></tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <p>{t.noRows}</p>
  {/if}
</section>
{#each [
  { title: t.reviewed, rows: sections.reviewed },
  { title: t.unusable, rows: sections.notUsable },
  { title: t.pending, rows: sections.pending },
] as group}
  <section>
    <h3>{group.title}</h3>
    {#each group.rows as row (row.id)}
      <article>
        <h4>{featureName(row.feature, ui.lang, t.missing)} <span>{word(row.reviewStatus)}</span></h4>
        <p class="note">{word(row.intendedAct)}, {word(row.territory)}</p>
        {#if row.originalClaimSpan}
          <p>{t.claim} {val(row.originalClaimNumber)}: <span lang="en">{row.originalClaimSpan}</span></p>
          {#if row.claimShortened === true}<p class="note">{t.shortened}</p>{/if}
        {/if}
        <dl class="record">
          {#each facts(row) as [label, value]}<dt>{label}</dt><dd>{value}</dd>{/each}
        </dl>
      </article>
    {:else}
      <p>{t.noRows}</p>
    {/each}
  </section>
{/each}
<section>
  <h3>{t.tasks}</h3>
  {#if tasks.length}
    <ul>
      {#each tasks as task}
        <li>
          {taskName(task.label, task.labelKey, ui.lang, t.missing)}{#if task.owner}{" (" + word(task.owner) + ")"}{/if}
          {#if task.features.length}<p class="note">{task.features.map(item => featureName(item, ui.lang, t.missing)).join(", ")}</p>{/if}
        </li>
      {/each}
    </ul>
  {:else}
    <p>{t.noRows}</p>
  {/if}
</section>
<section>
  <h3>{t.sources}</h3>
  {#if view.sources.length}
    <ul>
      {#each view.sources as source}
        <li>
          {sourceLabel(source)}: {val(source.locator)}
          <p class="note">{t.edition} {source.edition}, SHA-256 {source.sha256.slice(0, 12)}</p>
        </li>
      {/each}
    </ul>
  {:else}
    <p>{t.noRows}</p>
  {/if}
</section>
