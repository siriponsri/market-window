<script lang="ts">
  import { flushSync, onDestroy, tick, untrack } from "svelte";
  import { RESEARCH_EDITION_AS_OF, type Backend } from "../../lib/backend.ts";
  import type { PackSummary } from "../../lib/view.ts";
  import { formatDay } from "../../lib/dates.ts";
  import { drugHash, tr, ui, closeResearchTrace } from "../../lib/state.svelte.ts";
  import type { Key } from "../../lib/i18n.ts";
  import type { Binding, Pane, ResearchApi } from "../../lib/research/index.ts";
  import { actionsOf, NO_EDITION, paneView, type Action, type View } from "./model.ts";
  import { checkedPane, loadFixture, type FixtureKind } from "./fixtures.ts";
  import { groupTitle, questionText } from "./labels.ts";
  import TraceDrawer from "./TraceDrawer.svelte";
  import TrustSummary from "./TrustSummary.svelte";
  import EvidenceCard from "./EvidenceCard.svelte";
  import AuditTable from "./AuditTable.svelte";
  import ScopeFacts from "./ScopeFacts.svelte";
  import CiteButton from "./CiteButton.svelte";
  import EngineResultsCard from "./EngineResultsCard.svelte";

  // Dossier research route (#/drug/<id>/research). It reads through Backend.research and shows the
  // answer as returned, including an absent or unreadable edition. The fictional examples appear under
  // a visible FIXTURE notice in two cases only: no reader is wired, or the hash asks for them
  // explicitly (?fixture=current or ?fixture=stale) for review and tests before an edition is staged.
  let { backend, summary, id }: { backend: Backend; summary: PackSummary; id: string } = $props();

  type Load = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; pane: Pane; fixture: boolean };
  let loaded = $state<Load>({ status: "loading" });
  let seq = 0;

  const requested = new URLSearchParams(location.hash.split("?")[1] ?? "").get("fixture");
  let fixtureKind = $state<FixtureKind>(requested === "stale" ? "stale" : "current");
  const fixtureForced = requested === "current" || requested === "stale";

  const view = $derived<View | null>(loaded.status === "ready" ? paneView(loaded.pane) : null);
  const actions = $derived<Action[]>(view ? actionsOf(view.groups) : []);

  // A group can hold over a thousand fields (the S3 diagnostic arms). Rendering every card and audit
  // row costs thousands of citation buttons and DOM nodes. A group of up to FULL fields renders in
  // full. A larger group shows its first WINDOW fields and the reader adds STEP at a time or all of
  // them. The cards and the audit table share the window, nothing is dropped from the model, and
  // printing opens every group so the printed record stays complete.
  const WINDOW = 20;
  const STEP = 100;
  const FULL = 60;
  let limits = $state<Record<number, number>>({});
  // Print media can already match when the component mounts (navigating with print preview open).
  // Reading matches here, not only in the change listener, keeps the first render complete.
  let printing = $state(false);
  let prePrintLimits: Record<number, number> | null = null;
  // One idempotent setter for every print transition (media change, beforeprint, afterprint). On
  // open it snapshots the current screen limits and flushes so the full view exists before the
  // browser captures the print. On close it restores the pre-print limits, which also restores the
  // truncation notices derived from them. Repeated events with the same state change nothing.
  function setPrinting(next: boolean) {
    if (printing === next) return;
    printing = next;
    if (next) {
      prePrintLimits = { ...limits };
      flushSync();
    } else if (prePrintLimits) {
      limits = prePrintLimits;
      prePrintLimits = null;
    }
  }
  const total = (group: View["groups"][number]) => group.items.length;
  const limitOf = (i: number, group: View["groups"][number]) =>
    printing || total(group) <= FULL ? total(group) : Math.min(limits[i] ?? WINDOW, total(group));
  const visible = $derived(view ? view.groups.map((group, i) => group.items.slice(0, limitOf(i, group))) : []);
  const tableItems = $derived(visible.flat());
  const truncated = $derived(view ? tableItems.length < view.items.length : false);
  const fmt = (n: number) => new Intl.NumberFormat("en-US").format(n);

  // A pressed button can be replaced by its counterpart (Show all becomes Show only the first
  // fields), so focus returns to the group's second control after each change.
  const refocus = (i: number) => void tick().then(() => document.getElementById(`rp-all-${i}`)?.focus());
  function more(i: number) {
    limits[i] = (limits[i] ?? WINDOW) + STEP;
    const group = view?.groups[i];
    if (group && limits[i] >= total(group)) refocus(i);
  }
  function all(i: number, group: View["groups"][number]) {
    limits[i] = total(group);
    refocus(i);
  }
  function fewer(i: number) {
    limits[i] = WINDOW;
    refocus(i);
  }

  // Print and print preview open every group first. beforeprint fires for Ctrl+P and window.print().
  $effect(() => {
    const media = window.matchMedia("print");
    printing = media.matches;
    const open = () => setPrinting(true);
    const close = () => setPrinting(false);
    const change = (e: MediaQueryListEvent) => setPrinting(e.matches);
    window.addEventListener("beforeprint", open);
    window.addEventListener("afterprint", close);
    media.addEventListener("change", change);
    return () => {
      window.removeEventListener("beforeprint", open);
      window.removeEventListener("afterprint", close);
      media.removeEventListener("change", change);
    };
  });

  // A deliberate case selection (for example WF005) carries the verified case binding from the shared
  // workflow spec, so the reader returns the case scopes beside the general ones. General research
  // keeps binding null and stays separate from case evidence. A missing or non-case id yields null.
  async function caseBinding(): Promise<Binding | null> {
    try {
      const view = await backend.dossier({ caseId: id });
      return view?.sourceBinding ?? null;
    } catch {
      return null;
    }
  }

  async function load() {
    const mine = ++seq;
    loaded = { status: "loading" };
    limits = {};
    closeResearchTrace();
    // Tolerates a build in which MW-RP-BE has not added the reader yet.
    const reader = (backend as Backend & { research?: ResearchApi }).research;
    try {
      if (reader && !fixtureForced) {
        // The research edition is read at RESEARCH_EDITION_AS_OF with the installed base manifest
        // hash, not at the G2 pack cutoff. The selected case supplies its sourceBinding.
        const binding = await caseBinding();
        const pane = await reader.read({ baseDigest: summary.manifest_sha256, asOf: RESEARCH_EDITION_AS_OF, binding });
        if (mine === seq) loaded = { status: "ready", pane: checkedPane(pane) ?? NO_EDITION, fixture: false };
      } else {
        const file = await loadFixture(fixtureKind);
        if (mine === seq) loaded = { status: "ready", pane: checkedPane(file.pane) ?? NO_EDITION, fixture: true };
      }
    } catch (error) {
      if (mine === seq) loaded = { status: "error", message: error instanceof Error ? error.message : String(error) };
    }
  }

  // Only the fixture choice and the inputs re-run the read. The load itself is untracked, so
  // opening a drawer (which reads the drawer state) never triggers a second read that would close it.
  $effect(() => {
    void fixtureKind;
    untrack(() => void load());
  });

  $effect(() => {
    document.title = `${tr("modResearch")} | Market Window`;
    return () => {
      document.title = "Market Window";
    };
  });

  // Leaving the route closes any open research drawer without moving focus.
  onDestroy(() => {
    ui.researchDrawer = null;
  });

  const STATE_KEY: Record<Pane["state"], Key> = {
    available: "rpStateAvailable", partial: "rpStatePartial", unavailable: "rpStateUnavailable", incompatible: "rpStateIncompatible",
  };

  // A missing header field names its owner, or says that none is recorded.
  function shown(header: NonNullable<View["header"]>, key: "presentation" | "jurisdiction" | "channel"): string {
    const value = header[key];
    if (value) return value;
    const owner = header.missingOwners?.[key];
    return owner ? tr("rpMissingOwner", { owner }) : tr("rpMissingNoOwner");
  }
  // Citation (trace) numbers: the pane's trace list is indexed once per loaded pane instead of a
  // linear findIndex per card and row. First occurrence wins (published order preserved) and a
  // missing trace stays null, matching the previous traceNumber behaviour.
  const numbers = $derived.by(() => {
    const map = new Map<string, number>();
    if (loaded.status === "ready") {
      (loaded.pane.traces ?? []).forEach((t, i) => {
        if (!map.has(t.id)) map.set(t.id, i + 1);
      });
    }
    return map;
  });
  const number = (pane: Pane, traceId: string): number | null => (loaded.status === "ready" && pane === loaded.pane ? numbers.get(traceId) ?? null : null);
  // Each evidence group is a named region. Groups can share a kind and endpoint, so a repeated name
  // gets its position appended and every landmark name stays unique (axe landmark-unique).
  function groupLabel(groups: View["groups"], i: number): string {
    const base = (g: View["groups"][number]) =>
      g.scope?.endpoint ? `${groupTitle(g.scope, g.kind)}: ${g.scope.endpoint}` : groupTitle(g.scope, g.kind);
    const name = base(groups[i]);
    return groups.filter((g) => base(g) === name).length > 1 ? `${name} (${i + 1})` : name;
  }
</script>

{#if loaded.status === "loading"}
  <div class="state rp-state" role="status"><h2><svg class="icon" aria-hidden="true"><use href="#i-check"/></svg>{tr("loading")}</h2></div>
{:else if loaded.status === "error"}
  <nav class="crumb" aria-label={tr("crumbLabel")}><a href="#/">{tr("navDossiers")}</a><span aria-hidden="true">/</span><a href={drugHash(id)}>{tr("modOverview")}</a></nav>
  <h1>{tr("rpTitle")}</h1>
  <div class="state rp-state" role="alert"><h2><svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>{tr("rpReadErrorTitle")}</h2><p><code>{loaded.message}</code></p><button type="button" class="btn" onclick={load}>{tr("retry")}</button></div>
{:else}
  {@const pane = loaded.pane}
  <nav class="crumb" aria-label={tr("crumbLabel")}><a href="#/">{tr("navDossiers")}</a><span aria-hidden="true">/</span><a href={drugHash(id)}>{tr("modOverview")}</a><span aria-hidden="true">/</span><span>{tr("modResearch")}</span></nav>
  <h1>{tr("rpTitle")}</h1>
  <p class="lede rp-lede">{tr("rpLede")}</p>
  <p class="meta">
    <span>{tr("dEdition")} <b>{pane.edition ?? tr("metaNone")}</b></span>
    <span>{tr("rpMetaAsOf", { date: formatDay(RESEARCH_EDITION_AS_OF, ui.lang) })}</span>
    <span>{tr("rpMetaState")} <b>{tr(STATE_KEY[pane.state])}</b></span>
  </p>

  {#if loaded.fixture}
    <p class="asof rp-notice" role="note" data-testid="rp-fixture">
      <svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>
      <span>{tr("rpFixtureNotice")}</span>
    </p>
    <div class="chips rp-noprint" role="group" aria-label={tr("rpFixtureNotice")}>
      <button type="button" class="btn btn-2 btn-sm" aria-pressed={fixtureKind === "current"} onclick={() => (fixtureKind = "current")}>{tr("rpFixtureCurrent")}</button>
      <button type="button" class="btn btn-2 btn-sm" aria-pressed={fixtureKind === "stale"} onclick={() => (fixtureKind = "stale")}>{tr("rpFixtureStale")}</button>
    </div>
  {/if}

  {#if view?.stale}
    <p class="asof rp-notice" role="note" data-testid="rp-stale">
      <svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>
      <span><b>{tr("rpStaleTitle")}</b> {tr("rpStaleBody")}</span>
    </p>
  {/if}

  <EngineResultsCard />

  {#if pane.state === "unavailable" || pane.state === "incompatible"}
    <div class="state rp-state" role="status">
      <h2><svg class="icon" aria-hidden="true"><use href={pane.state === "unavailable" ? "#i-lock" : "#i-warn"}/></svg>{tr(pane.state === "unavailable" ? "rpUnavailableTitle" : "rpIncompatibleTitle")}</h2>
      <p>{tr(pane.state === "unavailable" ? "rpUnavailableBody" : "rpIncompatibleBody")}</p>
    </div>
  {:else if !view || view.items.length === 0}
    <div class="state rp-state" role="status"><h2><svg class="icon" aria-hidden="true"><use href="#i-close"/></svg>{tr("rpEmpty")}</h2></div>
  {:else}
    {@const current = view}
    <div class="grid-2">
      <div class="stack">
        <TrustSummary groups={current.groups} {pane} />
        {#if current.header}
        <section class="panel rp-panel" aria-labelledby="rp-hdr-h">
          <div class="panel-head">
            <h2 id="rp-hdr-h">{tr("rpHeaderTitle")}</h2>
            <span class="panel-meta">{tr("rpCutoff")} {formatDay(current.header.cutoff, ui.lang)}</span>
          </div>
          <div class="panel-body">
            <dl class="facts" data-testid="rp-header">
              <div class="row">
                <dt>{tr("rpCase")}</dt>
                <dd><span lang="en">{current.header.binding.caseId}</span><small><span lang="en">{tr("rpSpec")}: {current.header.binding.specId} {current.header.binding.version}</span></small></dd>
              </div>
              <div class="row"><dt>{tr("rpPresentation")}</dt><dd class="plain">{shown(current.header, "presentation")}</dd></div>
              <div class="row"><dt>{tr("rpJurisdiction")}</dt><dd class="plain">{shown(current.header, "jurisdiction")}</dd></div>
              <div class="row"><dt>{tr("rpChannel")}</dt><dd class="plain">{shown(current.header, "channel")}</dd></div>
            </dl>
            <details class="more">
              <summary>{tr("rpIdentity")}</summary>
              <dl class="rp-identity">
                <dt>{tr("rpSpecSha")}</dt><dd class="hash">{current.header.binding.specSha256}</dd>
                <dt>{tr("rpPacketSha")}</dt><dd class="hash">{current.header.binding.packetSha256}</dd>
              </dl>
            </details>
          </div>
        </section>
        {/if}
        {#each current.groups as group, i (i)}
          <section class="panel rp-panel" aria-label={groupLabel(current.groups, i)}>
            <div class="panel-head">
              <h2 id="rp-g{i}">{groupTitle(group.scope, group.kind)}</h2>
              {#if group.scope?.eventPeriod}<span class="panel-meta">{group.scope.eventPeriod}</span>{/if}
            </div>
            <div class="panel-body">
              <ScopeFacts scope={group.scope} />
              <div class="rp-group">
                {#each visible[i] as item (item.field.id)}
                  <EvidenceCard {item} number={number(pane, item.field.traceId)} />
                {/each}
              </div>
              {#if total(group) > FULL}
                {@const hidden = total(group) - visible[i].length}
                {@const hiddenWithheld = group.items.slice(visible[i].length).filter((item) => item.withheld).length}
                <div class="rp-more rp-noprint">
                  <p class="small" role="status">
                    {tr("rpShowing", { shown: fmt(visible[i].length), total: fmt(total(group)) })}
                    {#if hiddenWithheld > 0}{tr("rpHiddenWithheld", { n: fmt(hiddenWithheld) })}{/if}
                  </p>
                  <div class="chips">
                    {#if hidden > 0}
                      <button type="button" class="btn btn-2 btn-sm" onclick={() => more(i)}>{tr("rpShowMore", { n: fmt(Math.min(STEP, hidden)) })}</button>
                    {/if}
                    {#if hidden > 0}
                      <button type="button" class="btn btn-2 btn-sm" id="rp-all-{i}" onclick={() => all(i, group)}>{tr("rpShowAll", { n: fmt(total(group)) })}</button>
                    {:else}
                      <button type="button" class="btn btn-2 btn-sm" id="rp-all-{i}" onclick={() => fewer(i)}>{tr("rpShowFewer", { n: fmt(WINDOW) })}</button>
                    {/if}
                  </div>
                </div>
              {/if}
            </div>
          </section>
        {/each}
        <section class="panel rp-panel rp-audit-panel" aria-labelledby="rp-audit-h">
          <div class="panel-head">
            <h2 id="rp-audit-h">{tr("rpAuditTitle")}</h2>
            <span class="panel-meta">{tr("rpAuditMeta")}</span>
          </div>
          <div class="panel-body">
            <AuditTable items={tableItems} number={(traceId) => number(pane, traceId)} />
            {#if truncated}
              <p class="small rp-noprint rp-audit-note">{tr("rpAuditPartial", { shown: fmt(tableItems.length), total: fmt(current.items.length) })}</p>
            {/if}
          </div>
        </section>
      </div>
      <div class="stack">
        <section class="panel rp-panel" aria-labelledby="rp-act-h">
          <div class="panel-head"><h2 id="rp-act-h">{tr("rpActionsTitle")}</h2><span class="panel-meta">{tr("rpActionsMeta")}</span></div>
          {#if actions.length === 0}
            <p class="empty">{tr("rpActionsEmpty")}</p>
          {:else}
            <ul class="rp-actions">
              {#each actions as action (action.item?.field.id ?? action.kind)}
                <li>
                  <b>{questionText(action)}</b>
                  {#if action.item}
                    {#if action.owner}<span class="small">{tr("rpOwner", { owner: action.owner })}</span>{:else}<span class="small">{tr("rpOwnerNone")}</span>{/if}
                    <CiteButton fieldId={action.item.field.id} label={action.item.field.label} trace={action.item.trace} number={number(pane, action.item.field.traceId)} />
                  {/if}
                </li>
              {/each}
            </ul>
          {/if}
        </section>
      </div>
    </div>
  {/if}
{/if}

<TraceDrawer />
