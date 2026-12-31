<script lang="ts">
  import { onMount, untrack } from "svelte";
  import PageHeader from "../PageHeader.svelte";
  import { formatDay, localDay } from "../../lib/dates.ts";
  import type { Backend, SearchHit } from "../../lib/backend.ts";
  import { papersHash, ui, type PaperKind } from "../../lib/state.svelte.ts";
  import type { PackSummary } from "../../lib/view.ts";
  import type { ModuleView, ModuleId } from "../../lib/g3/index.ts";
  import { defaultModuleTerritory } from "../../lib/g3/a/registry.ts";
  import { papers } from "../../lib/strings/papers.ts";
  import { changeLetterRoute, letterItems, letterRoutes, readForm, type PaperForm, type LetterRoute } from "../../lib/papers/model.ts";
  import { scenarioName } from "../../lib/papers/words.ts";
  import FtoPaper from "./FtoPaper.svelte";
  import LetterPaper from "./LetterPaper.svelte";
  import ProposalPaper from "./ProposalPaper.svelte";
  import PortfolioPaper from "./PortfolioPaper.svelte";

  let { backend, summary, kind, id }: { backend: Backend; summary: PackSummary; kind: PaperKind | ""; id: string } = $props();
  let query = $state("");
  let hits = $state<SearchHit[]>([]);
  let chosen = $state<PaperKind>("fto");
  let loaded = $state<{ key: string; view: ModuleView; extra: ModuleView | null; drugName: string } | null>(null);
  let saved = $state<{ key: string; form: PaperForm } | null>(null);
  let errorKey = $state("");
  let saveFailed = $state(false);
  const t = $derived(papers[ui.lang]);
  const ready = $derived(kind === "portfolio" || (!!kind && !!id));
  const key = $derived("market-window:papers:1:" + kind + ":" + id);
  const readKey = $derived(JSON.stringify([key, summary.release_id, summary.cutoff]));
  const current = $derived(loaded?.key === readKey ? loaded : null);
  const form = $derived(saved?.key === key ? saved.form : null);
  const drugKinds = ["fto", "letter", "proposal"] as const;
  const kinds = [...drugKinds, "portfolio"] as const;
  const fields = {
    fto: ["decision", "role"],
    letter: ["company", "sender", "position", "addressee", "subject", "request", "date"],
    proposal: ["funding", "owner", "assumptions", "milestones", "stop", "approval"],
    portfolio: [],
  } as const;
  const longFields = new Set(["request", "assumptions", "milestones", "stop", "approval"]);
  const items = $derived(current && form && kind === "letter"
    ? letterItems(current.view, current.extra, form.route, ui.lang, t.missing) : []);
  /** A letter to the FDA carries regulatory records, so it states the edition of that module.
   * A proposal and a portfolio report rest on the drug release. Their module edition only names the fictional examples. */
  const edition = $derived(kind === "proposal" || kind === "portfolio"
    ? { id: summary.release_id, asOf: summary.cutoff }
    : (kind === "letter" && form?.route === "fda" && current?.extra || current?.view)?.edition);
  const scenarios = $derived(kind === "proposal" ? current?.view.rows.filter(row => row.draft !== true) ?? [] : []);
  const batches = $derived(kind === "portfolio" && current
    ? [...new Set(current.view.rows.map(row => String(row.importId)))] : []);

  function initial(): PaperForm {
    return {
      route: "dip", enclosures: [], alternatives: [],
      date: localDay(), request: t.requests.dip,
      decision: "", role: "", company: "", sender: "", position: "", addressee: "", subject: "",
      main: "", funding: "", owner: "", assumptions: "", milestones: "", stop: "", approval: "", batch: "",
    };
  }

  $effect(() => {
    if (!ready) return;
    const storageKey = key;
    let values = untrack(initial);
    try {
      values = readForm(localStorage.getItem(storageKey), values);
    } catch {
      saveFailed = true;
    }
    saved = { key: storageKey, form: values };
  });

  $effect(() => {
    if (!form || !ready) return;
    try {
      localStorage.setItem(key, JSON.stringify(form));
      saveFailed = false;
    } catch {
      saveFailed = true;
    }
  });

  $effect(() => {
    if (!ready) return;
    const requestKey = readKey;
    const drug = id;
    const release = summary.release_id;
    const cutoff = summary.cutoff;
    const module: ModuleId = kind === "proposal" ? "studio" : kind === "portfolio" ? "portfolio" : "fto";
    const second: ModuleId | null = kind === "portfolio" ? "scout" : kind === "letter" ? "regulatory" : null;
    let active = true;
    loaded = null;
    errorKey = "";
    const read = (module: ModuleId) => backend.g3.readModule({
      module, drugId: module === "portfolio" || module === "scout" ? undefined : drug,
      territory: defaultModuleTerritory(module), release, cutoff, horizon: 24,
    });
    const name = drug ? backend.dossier(drug).then(result => result?.drug.display_name ?? drug).catch(() => drug) : "";
    void Promise.all([read(module), second && read(second), name])
      .then(([view, extra, drugName]) => {
        if (!active) return;
        if (view.module !== module || (extra && extra.module !== second)) {
          errorKey = requestKey;
          return;
        }
        loaded = { key: requestKey, view, extra, drugName };
      })
      .catch(() => {
        if (active) errorKey = requestKey;
      });
    return () => { active = false; };
  });

  $effect(() => {
    if (!kind || !current || !edition) return;
    const previous = document.title;
    const name = [t[kind], current.drugName].filter(Boolean).join(", ");
    document.title = name;
    const text = (value: string) => JSON.stringify(value.replace(/[\r\n\f]/g, " "));
    const sheet = new CSSStyleSheet();
    // Page 1 shows the document header, so the running header starts on page 2.
    sheet.insertRule("@page working-paper { @top-left { content: " + text(name) + "; }" +
      " @top-right { content: " + text(t.edition + ": " + edition.id) + "; }" +
      " @bottom-left { content: " + text(t.draft) + "; } }");
    sheet.insertRule("@page working-paper:first { @top-left { content: none; } @top-right { content: none; } }", 1);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    return () => {
      document.title = previous;
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(item => item !== sheet);
    };
  });

  onMount(() => {
    document.documentElement.classList.add("papers-open");
    return () => document.documentElement.classList.remove("papers-open");
  });

  async function search(event: SubmitEvent) {
    event.preventDefault();
    try {
      hits = (await backend.search(query)).hits;
    } catch {
      hits = [];
    }
  }

  function clear() {
    saved = { key, form: initial() };
  }

  function setRoute(values: PaperForm, route: LetterRoute) {
    if (route === values.route) return;
    saved = { key, form: { ...changeLetterRoute(values, route), request: t.requests[route] } };
  }

  function toggle(list: string[], value: string, checked: boolean) {
    return checked ? [...list, value] : list.filter(item => item !== value);
  }
</script>

<div class="paper-page">
  <PageHeader title={t.title} />
  {#if !ready}
    <p>{t.intro}</p>
    <h2>{t.choose}</h2>
    <ul class="choices">
      {#each kinds as item}
        <li><a href={papersHash(item)}>{t[item]}</a><p>{t.needs[item]}</p></li>
      {/each}
    </ul>
    {#if !kind}
      <label for="kind">{t.selectKind}</label>
      <select id="kind" bind:value={chosen}>
        {#each drugKinds as item}<option value={item}>{t[item]}</option>{/each}
      </select>
    {/if}
    <form onsubmit={search}>
      <label for="drug-search">{t.search}</label>
      <input id="drug-search" bind:value={query} />
      <button class="btn" type="submit">{t.search}</button>
    </form>
    <ul>
      {#each hits as hit}
        <li><a href={papersHash(kind || chosen, hit.drug_id)}>{hit.display_name}</a></li>
      {/each}
    </ul>
  {:else}
    <nav class="kinds" aria-label={t.kinds}>
      {#each kinds as item}
        <a href={papersHash(item, id)} aria-current={item === kind ? "page" : undefined}>{t[item]}</a>
      {/each}
    </nav>
  {/if}
  {#if ready && errorKey === readKey}
    <p role="alert">{t.failed}</p>
  {:else if ready && (!current || !form || !kind || !edition)}
    <p role="status">{t.loading}</p>
  {:else if current && form && kind && edition}
    {@const { view, extra, drugName } = current}
    <div class="actions">
      <button type="button" class="btn" onclick={() => window.print()}>{t.print}</button>
      <button type="button" class="btn btn-2" onclick={clear}>{t.clear}</button>
      {#if id}<a href={papersHash(kind)}>{t.change}</a>{/if}
    </div>
    {#if saveFailed}<p role="status">{t.saveFailed}</p>{/if}
    <div class="layout">
      <div class="form" data-testid="paper-form">
        {#if kind === "letter"}
          <label for="route">{t.route}</label>
          <select id="route" value={form.route} onchange={event => setRoute(form, event.currentTarget.value as LetterRoute)}>
            {#each letterRoutes as route}<option value={route}>{t[route]}</option>{/each}
          </select>
        {/if}
        {#if scenarios.length}
          <label for="paper-scenario">{t.scenario}</label>
          <select id="paper-scenario" value={form.main} onchange={event => {
            form.main = event.currentTarget.value;
            form.funding = String(scenarios.find(row => row.id === form.main)?.investment ?? "");
          }}>
            <option value="">{t.chooseScenario}</option>
            {#each scenarios as row}
              <option value={row.id}>{scenarioName(row, ui.lang, t.missing)}{row.synthetic === true ? " (" + t.fictional + ")" : ""}</option>
            {/each}
          </select>
          <fieldset>
            <legend>{t.alternatives}</legend>
            {#each scenarios.filter(row => row.id !== form.main) as row}
              <label>
                <input type="checkbox" checked={form.alternatives.includes(row.id)} onchange={event => {
                  form.alternatives = toggle(form.alternatives, row.id, event.currentTarget.checked);
                }} />
                {scenarioName(row, ui.lang, t.missing)}{row.synthetic === true ? " (" + t.fictional + ")" : ""}
              </label>
            {/each}
          </fieldset>
        {/if}
        {#if batches.length}
          <label for="batch">{t.batch}</label>
          <select id="batch" value={batches.includes(form.batch) ? form.batch : batches[0]} onchange={event => {
            form.batch = event.currentTarget.value;
          }}>
            {#each batches as batch}<option value={batch}>{batch}</option>{/each}
          </select>
        {/if}
        {#each fields[kind] as field}
          <label for={"field-" + field}>{t[field]}</label>
          {#if longFields.has(field)}
            <textarea id={"field-" + field} bind:value={form[field]}></textarea>
          {:else}
            <input id={"field-" + field} type={field === "date" ? "date" : "text"} bind:value={form[field]} />
          {/if}
        {/each}
        {#if kind === "letter"}
          <fieldset>
            <legend>{t.enclosures}</legend>
            {#if items.length > 1}
              <div class="actions">
                <button type="button" class="btn btn-2" onclick={() => form.enclosures = items.map(item => item.id)}>{t.all}</button>
                <button type="button" class="btn btn-2" onclick={() => form.enclosures = []}>{t.none}</button>
              </div>
            {/if}
            {#each items as item}
              <label>
                <input type="checkbox" checked={form.enclosures.includes(item.id)} onchange={event => {
                  form.enclosures = toggle(form.enclosures, item.id, event.currentTarget.checked);
                }} />
                {item.label}
              </label>
            {:else}
              <p>{t.noEnclosures}</p>
            {/each}
          </fieldset>
        {/if}
      </div>
      <article class="paper" data-testid="paper-preview">
        <header>
          <h2>{t[kind]}</h2>
          {#if drugName}<p class="drug">{drugName}</p>{/if}
          <p class="note">{t.edition}: {edition.id}, {formatDay(edition.asOf, ui.lang)}</p>
          <p class="note">{t.draft}</p>
        </header>
        {#if kind === "fto"}
          <FtoPaper {view} {form} {t} />
        {:else if kind === "letter"}
          <LetterPaper {items} {form} {t} />
        {:else if kind === "proposal"}
          <ProposalPaper rows={scenarios} {form} {t} {id} />
        {:else if extra}
          <PortfolioPaper {view} scout={extra} {form} {t} />
        {/if}
      </article>
    </div>
  {/if}
</div>

<style>
  .paper-page { padding: var(--s5); min-width: 0; }
  .choices { display: grid; gap: var(--s3); margin: var(--s4) 0; }
  .choices a { font-weight: 700; }
  .kinds { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s5); border-bottom: 1px solid var(--line); }
  .kinds a { padding: var(--s2) 0; color: var(--ink-2); font-weight: 600; text-decoration: none; }
  .kinds a:hover { color: var(--ink); text-decoration: underline; }
  .kinds a[aria-current="page"] { color: var(--ink); box-shadow: inset 0 -3px 0 var(--brand); }
  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s3); margin: var(--s4) 0; }
  fieldset .actions { margin: 0 0 var(--s2); }
  .layout { display: grid; grid-template-columns: minmax(260px, 360px) minmax(0, 794px); gap: var(--s5); }
  .form { display: grid; gap: var(--s2); align-content: start; min-width: 0; }
  /* A portfolio report with one import has nothing to fill in. */
  .layout:not(:has(.form > *)) { grid-template-columns: minmax(0, 794px); }
  .form:not(:has(> *)) { display: none; }
  label { display: block; font-weight: 600; margin-top: var(--s2); }
  input:not([type=checkbox]), select, textarea {
    width: 100%; min-width: 0; min-height: 40px; padding: var(--s2); font: inherit; color: var(--ink);
    background: var(--surface); border: 1.5px solid var(--ctl); border-radius: var(--r-control);
  }
  textarea { min-height: 100px; }
  fieldset { min-width: 0; margin: var(--s2) 0 0; padding: 0; border: 0; overflow-wrap: anywhere; }
  legend { padding: 0; margin-bottom: var(--s2); font-weight: 600; }
  fieldset label { display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: var(--s2); font-weight: 400; }
  fieldset input { width: 18px; height: 18px; margin: 3px 0 0; accent-color: var(--accent-fill); }

  /* The paper is black on white in both themes, as it will print. */
  .paper { color: #111613; background: #fff; border: 1px solid var(--line); padding: clamp(16px, 4vw, 48px); min-width: 0; overflow-wrap: anywhere; }
  .paper header { border-bottom: 2px solid #111613; margin-bottom: 20px; padding-bottom: 12px; }
  .paper header p { margin: 0; }
  .paper h2 { margin: 0; font-size: 1.5rem; line-height: 1.3; color: inherit; }
  .paper .drug { font-size: 1.125rem; font-weight: 600; margin-bottom: 8px; }
  .paper :global(.note) { color: #4b524e; margin: 0; }
  .paper :global(a) { color: #185d66; }
  .paper :global(section) { margin-top: 28px; }
  .paper :global(h3) { margin: 0 0 8px; font-size: 1.125rem; break-after: avoid; color: inherit; }
  .paper :global(article) { padding: 12px 0; border-top: 1px solid #c4c9c6; }
  .paper :global(h4) { margin: 0; font-size: 1rem; break-after: avoid; color: inherit; }
  .paper :global(h4 span) { margin-left: 8px; font-weight: 400; }
  .paper :global(article p) { margin: 4px 0; }
  .paper :global(.record) { display: grid; grid-template-columns: minmax(120px, 30%) minmax(0, 1fr); gap: 4px 16px; margin: 8px 0; }
  .paper :global(.record dt) { color: #4b524e; }
  .paper :global(.record dd) { margin: 0; color: inherit; }
  .paper :global(ul), .paper :global(ol) { margin: 0; padding-left: 20px; }
  .paper :global(ul) { list-style: disc; }
  .paper :global(ol) { list-style: decimal; }
  .paper :global(li) { margin-bottom: 8px; break-inside: avoid; }
  .paper :global(table) { width: 100%; table-layout: fixed; border-collapse: collapse; }
  .paper :global(table.narrow) { max-width: 420px; }
  .paper :global(th), .paper :global(td) { border-bottom: 1px solid #c4c9c6; padding: 6px 12px 6px 0; vertical-align: top; text-align: left; color: inherit; }
  .paper :global(thead th) { border-bottom-color: #111613; vertical-align: bottom; }
  .paper :global(tbody th) { font-weight: 400; }
  .paper :global(.num) { text-align: right; padding-right: 0; padding-left: 12px; }
  .paper :global(thead) { display: table-header-group; }
  .paper :global(tr) { break-inside: avoid; }
  .paper :global(.pre) { white-space: pre-wrap; }

  @media (max-width: 999px) {
    .layout { grid-template-columns: minmax(0, 1fr); }
    .paper-page { padding: var(--s3); }
  }
  @media screen {
    .choices a { display: inline-flex; align-items: center; min-height: 44px; }
    .kinds a { display: inline-flex; align-items: center; min-height: 44px; }
    .kinds a[aria-current="page"] { box-shadow: inset 0 -2px 0 var(--link); }
    .form:has(> *) {
      padding: var(--s4);
      background: var(--surface-2);
      border: 1px solid var(--line);
      border-radius: var(--r-panel);
      align-self: start;
    }
  }
  @media print {
    :global(html.papers-open) { font-size: 14px; }
    :global(html.papers-open body *:not(:has(.paper)):not(.paper):not(.paper *)) { display: none !important; }
    :global(html.papers-open body *:has(.paper)) {
      display: block !important;
      position: static !important;
      overflow: visible !important;
      height: auto !important;
      max-width: none !important;
      margin: 0 !important;
      padding: 0 !important;
      background: white !important;
      color: black !important;
      border: 0 !important;
    }
    .paper { width: 100%; border: 0; padding: 0; background: white; color: black; }
    .paper :global(a) { color: black; }
    .paper :global(section) { margin-top: 16px; }
    .paper :global(tbody th), .paper :global(td) { padding-block: 3px; }
    .paper :global(.screen) { display: none !important; }
    :global(html.papers-open body) { page: working-paper; background: white; }
  }
  @page working-paper {
    size: A4;
    margin: 24mm 18mm 20mm;
    @top-left { font: 9pt "Source Sans 3", "Noto Sans Thai", sans-serif; color: #333; }
    @top-right { font: 9pt "Source Sans 3", "Noto Sans Thai", sans-serif; color: #333; text-align: right; }
    @bottom-left { font: 9pt "Source Sans 3", "Noto Sans Thai", sans-serif; color: #333; }
    @bottom-right { content: counter(page); font: 9pt "Source Sans 3", sans-serif; color: #333; }
  }
</style>
