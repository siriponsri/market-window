<script lang="ts">
  import { isDesktop, type Backend } from "../../lib/backend.ts";
  import type { PackSummary } from "../../lib/view.ts";
  import { ui } from "../../lib/state.svelte.ts";
  import { formatDay, localDay } from "../../lib/dates.ts";
  import { workspaceStrings } from "../../lib/strings/workspace.ts";
  import { groups, groupOf, entries, createPack, readPack, preview, apply, undo, deviceStore, previousKey, type Group, type Pack, type Store } from "../../lib/workspace/index.ts";
  import PageHeader from "../PageHeader.svelte";

  let { summary }: { backend: Backend; summary: PackSummary } = $props();
  const t = $derived(workspaceStrings[ui.lang]);
  const privateGroups: Group[] = ["fto", "portfolio", "scenarios", "documents", "other"];
  const leftOut: Group[] = ["fto", "portfolio", "scenarios", "documents"];
  const none = (): Record<Group, number> => ({ fto: 0, portfolio: 0, scenarios: 0, preferences: 0, documents: 0, other: 0 });
  // Reading localStorage can itself fail, so the store is opened inside each guarded step.
  const store = (): Store => deviceStore(localStorage, isDesktop());

  let audience = $state("mine");
  let note = $state("");
  let selected = $state<Group[]>([...groups]);
  let choice = $state<Partial<Record<Group, "keep" | "use">>>({});
  let counts = $state(none());
  let pack = $state.raw<Pack | null>(null);
  let rows = $state.raw<ReturnType<typeof preview>>([]);
  let status = $state("");
  let failed = $state(false);
  let canUndo = $state(false);
  let busy = $state(false);

  const total = $derived(groups.reduce((sum, group) => sum + counts[group], 0));
  const ready = $derived(groups.some((group) => counts[group] > 0 && selected.includes(group)));

  function refresh() {
    const next = none();
    const now = store();
    for (const [name] of entries(now)) next[groupOf(name)]++;
    counts = next;
    canUndo = now.getItem(previousKey) !== null;
  }
  function say(message: string, error = false) {
    status = message;
    failed = error;
  }
  function errorMessage(error: unknown) {
    const key = error instanceof Error ? error.message : "";
    const known = t as Record<string, string>;
    say(`${t.failed} ${key === "undo" ? t.undoError : Object.hasOwn(known, key) ? known[key] : t.generic}`, true);
  }
  async function guarded(step: () => Promise<void>) {
    if (busy) return;
    busy = true;
    try { await step(); } catch (error) { errorMessage(error); } finally { busy = false; }
  }
  $effect(() => {
    try { refresh(); } catch { say(workspaceStrings[ui.lang].generic, true); }
  });

  function changeAudience() {
    selected = groups.filter((group) => audience === "mine" || !leftOut.includes(group));
  }
  const save = () => guarded(async () => {
    const file = await createPack(store(), { packDigest: summary.manifest_sha256, releaseId: summary.release_id }, audience, note, $state.snapshot(selected));
    const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `market-window-work-${localDay().replaceAll("-", "")}.mwpack`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say(t.saved);
  });
  async function open(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    pack = null;
    choice = {};
    await guarded(async () => {
      if (file.size > 10_000_000) throw Error("size");
      const next = await readPack(await file.text());
      rows = preview(store(), next).filter((row) => row.new + row.same + row.different > 0);
      pack = next;
      say("");
    });
    input.value = "";
  }
  const importPack = () => guarded(async () => {
    if (!pack) return;
    const count = await apply(store(), pack, groups.filter((group) => choice[group] === "use"));
    pack = null;
    refresh();
    say(`${t.imported} ${count}`);
  });
  const undoImport = () => guarded(async () => {
    const { kept } = await undo(store());
    refresh();
    say(kept ? `${t.undone} ${t.keptSince} ${kept}` : t.undone);
  });
</script>

<PageHeader title={t.title} />

<div class="workspace" data-testid="workspace">
  <p class="lede">{t.integrity}</p>

  <section aria-labelledby="save-heading">
    <h2 id="save-heading">{t.save}</h2>
    {#if total === 0}
      <p>{t.empty}</p>
    {:else}
      <label class="field"><span>{t.audience}</span>
        <select bind:value={audience} onchange={changeAudience}>
          <option value="mine">{t.mine}</option>
          <option value="someone">{t.someone}</option>
        </select>
      </label>
      <ul class="groups">
        {#each groups.filter((group) => counts[group] > 0) as group (group)}
          <li>
            <label class="pick">
              <input type="checkbox" value={group} bind:group={selected} />
              <span>{t[group]} ({counts[group]}){#if privateGroups.includes(group)}<small>{t.private}</small>{/if}</span>
            </label>
          </li>
        {/each}
      </ul>
      <label class="field"><span>{t.note}</span><textarea maxlength="2000" bind:value={note}></textarea></label>
      {#if !ready}<p class="small">{t.nothing}</p>{/if}
      <button type="button" class="btn" disabled={!ready || busy} onclick={save}>{t.download}</button>
    {/if}
  </section>

  <section aria-labelledby="open-heading">
    <h2 id="open-heading">{t.open}</h2>
    <label class="field"><span>{t.choose}</span><input type="file" accept=".mwpack,application/json" disabled={busy} onchange={open} /></label>
    {#if pack}
      <p>{t.fromFile} {formatDay(localDay(new Date(pack.createdAt)), ui.lang)}</p>
      {#if pack.note}<p class="note"><b>{t.noteLabel}:</b> {pack.note}</p>{/if}
      {#if pack.app.packDigest !== summary.manifest_sha256}<p class="warn">{t.edition}</p>{/if}
      <ul class="groups">
        {#each rows as row (row.group)}
          <li>
            <b>{t[row.group]}</b>
            <p>{t.new}: {row.new}, {t.same}: {row.same}, {t.different}: {row.different}</p>
            {#if row.different}
              <fieldset>
                <legend>{t.keepLabel}</legend>
                <label class="pick"><input type="radio" name={`choice-${row.group}`} checked={choice[row.group] !== "use"} onchange={() => (choice[row.group] = "keep")} /> <span>{t.keep}</span></label>
                <label class="pick"><input type="radio" name={`choice-${row.group}`} checked={choice[row.group] === "use"} onchange={() => (choice[row.group] = "use")} /> <span>{t.use}</span></label>
              </fieldset>
            {/if}
          </li>
        {/each}
      </ul>
      <button type="button" class="btn" disabled={busy} onclick={importPack}>{t.apply}</button>
    {/if}
    {#if canUndo && !pack}<button type="button" class="btn btn-2" disabled={busy} onclick={undoImport}>{t.undo}</button>{/if}
  </section>

  <p class="status" class:failed role="status" aria-live="polite">{status}</p>
</div>

<style>
  .workspace { max-width: 52rem; min-width: 0; }
  section { display: grid; justify-items: start; gap: var(--s4); border-top: 1px solid var(--line); margin-top: var(--s5); padding-top: var(--s5); }
  .field { display: grid; gap: 4px; width: 100%; max-width: 36rem; }
  .field > span, legend { font-size: var(--t-sm); font-weight: 600; color: var(--ink-2); }
  select, textarea { min-height: 36px; max-width: 100%; padding: 6px 10px; border: 1px solid var(--ctl); border-radius: var(--r-control); background: var(--surface); color: var(--ink); font: inherit; }
  textarea { min-height: 5rem; resize: vertical; }
  input[type="file"] { max-width: 100%; min-height: 36px; font: inherit; font-size: var(--t-sm); }
  .groups { list-style: none; width: 100%; padding: 0; }
  .groups li { border-bottom: 1px solid var(--line); padding: var(--s3) 0; }
  .pick { display: flex; gap: var(--s2); align-items: baseline; min-height: 28px; }
  fieldset { display: flex; flex-wrap: wrap; gap: 0 var(--s5); margin: var(--s2) 0 0; padding: 0; border: 0; }
  small { display: block; color: var(--muted); font-size: var(--t-sm); }
  .note { white-space: pre-wrap; overflow-wrap: anywhere; }
  .warn { font-weight: 600; }
  .status { min-height: 1.6em; margin-top: var(--s4); }
  @media screen {
    .workspace section {
      padding: var(--s5) clamp(14px, 2.4vw, 28px);
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: var(--r-panel);
    }
    .workspace :is(select, input[type="file"], .btn) { min-height: 44px; }
  }
  .status.failed { color: var(--red); font-weight: 600; }
</style>
