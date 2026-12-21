<script lang="ts">
  import { onMount } from "svelte";
  import { t } from "../../lib/strings/monitor.ts";
  import {
    addWatch,
    fetchReport,
    fetchReportIndex,
    fetchWatchList,
    sanitiseSections,
    type AddWatchData,
    type MonitorFrequency,
    type MonitorHistoryEntry,
    type MonitorReport,
    type WatchItemView,
    type WatchListLimits,
  } from "../../lib/monitor.ts";
  import WatchForm from "./WatchForm.svelte";
  import WatchList from "./WatchList.svelte";
  import ReportView from "./ReportView.svelte";

  let items = $state<WatchItemView[]>([]);
  let limits = $state<Partial<WatchListLimits>>({});
  let loading = $state(true);
  let loadError = $state("");

  let selectedId = $state<string | null>(null);
  let report = $state<MonitorReport | null>(null);
  let history = $state<MonitorHistoryEntry[]>([]);
  let reportLoading = $state(false);
  let reportError = $state("");
  let selectedDate = $state<string | null>(null);
  let reportSeq = 0;
  let watchSeq = 0;

  function sanitiseReport(raw: MonitorReport): MonitorReport {
    return { ...raw, sections: sanitiseSections(raw.sections) };
  }

  async function loadWatch() {
    const mine = ++watchSeq;
    loading = true;
    loadError = "";
    const envelope = await fetchWatchList();
    if (mine !== watchSeq) return;
    if (envelope.error || !envelope.data) {
      loadError = envelope.error ?? "watch list failed";
      items = [];
      loading = false;
      return;
    }
    items = envelope.data.items ?? [];
    limits = envelope.data.limits ?? {};
    loading = false;
  }

  async function loadIndex(id: string, preferredDate?: string) {
    const mine = ++reportSeq;
    reportLoading = true;
    reportError = "";
    const envelope = await fetchReportIndex(id);
    if (mine !== reportSeq) return;
    if (envelope.error || !envelope.data) {
      report = null;
      history = [];
      selectedDate = null;
      reportError = envelope.error ?? "report failed";
      reportLoading = false;
      return;
    }
    history = envelope.data.history ?? [];
    const targetDate = preferredDate ?? envelope.data.latest?.date ?? history[0]?.date;
    if (!targetDate) {
      report = null;
      selectedDate = null;
      reportLoading = false;
      return;
    }
    if (envelope.data.latest && envelope.data.latest.date === targetDate) {
      report = sanitiseReport(envelope.data.latest);
      selectedDate = targetDate;
      reportLoading = false;
      return;
    }
    reportLoading = false;
    await loadReport(id, targetDate);
  }

  async function loadReport(id: string, date: string) {
    const mine = ++reportSeq;
    reportLoading = true;
    reportError = "";
    const envelope = await fetchReport(id, date);
    if (mine !== reportSeq) return;
    selectedDate = date;
    if (envelope.error || !envelope.data) {
      reportError = envelope.error ?? "report failed";
      report = null;
    } else {
      report = sanitiseReport(envelope.data);
    }
    reportLoading = false;
  }

  function selectItem(id: string) {
    selectedId = id;
    report = null;
    history = [];
    selectedDate = null;
    void loadIndex(id);
  }

  function selectDate(date: string) {
    if (!selectedId) return;
    void loadReport(selectedId, date);
  }

  function retryReport() {
    if (!selectedId) return;
    if (selectedDate) void loadReport(selectedId, selectedDate);
    else void loadIndex(selectedId);
  }

  async function handleAdd(value: { ingredient: string; frequency: MonitorFrequency; weekday: number | null }): Promise<{ ok: boolean; existing?: boolean; message?: string }> {
    const envelope = await addWatch(value);
    if (envelope.error || !envelope.data) {
      const message = envelope.errorCode === "ADD_LIMIT_REACHED" || envelope.errorCode === "WATCHLIST_FULL"
        ? t("monErrRateLimited")
        : t("monErrAddFailed", { message: envelope.error ?? "" });
      return { ok: false, message };
    }
    const data: AddWatchData = envelope.data;
    if (data.limits) {
      limits = {
        maxActive: data.limits.maxActive,
        activeCount: data.limits.activeCount,
        addPerIpPerDay: data.limits.addPerIpPerDay,
        ttlDays: data.limits.ttlDays,
      };
    }
    await loadWatch();
    selectItem(data.item.id);
    return { ok: true, existing: data.existing };
  }

  onMount(() => {
    void loadWatch();
  });
</script>

<div class="monitor-page" data-testid="monitor-page">
  <header class="monitor-header">
    <h1>{t("monTitle")}</h1>
    <p class="monitor-subtitle">{t("monSubtitle")}</p>
    <p class="monitor-notice" role="note" data-testid="monitor-page-notice">{t("monNotice")}</p>
  </header>

  <div class="monitor-grid">
    <WatchForm
      maxActive={limits.maxActive ?? 10}
      activeCount={limits.activeCount ?? items.length}
      addPerIp={limits.addPerIpPerDay ?? 2}
      ttlDays={limits.ttlDays ?? 30}
      onAdd={handleAdd}
    />
    <WatchList
      {items}
      {selectedId}
      loading={loading}
      error={loadError}
      onRetry={() => void loadWatch()}
      onSelect={selectItem}
    />
  </div>

  {#if selectedId}
    <ReportView
      {report}
      {history}
      loading={reportLoading}
      error={reportError}
      onSelectDate={selectDate}
      onRetry={retryReport}
    />
  {/if}

  <p class="monitor-disclaimer">{t("monDisclaimer")}</p>
</div>

<style>
  .monitor-page {
    max-width: 1100px;
    margin: 0 auto;
    padding: var(--s4, 24px) var(--s3, 16px) var(--s5, 40px);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--s3, 16px);
  }
  .monitor-header h1 {
    margin: 0;
    font-size: clamp(1.4rem, 2.4vw, 2rem);
    line-height: 1.25;
    color: var(--head);
  }
  .monitor-subtitle {
    max-width: 74ch;
    margin-top: var(--s2);
    font-size: var(--t-md, 1rem);
    line-height: 1.6;
    color: var(--ink-2);
    overflow-wrap: break-word;
    text-wrap: pretty;
  }
  .monitor-notice {
    max-width: 74ch;
    margin-top: var(--s2);
    padding: 10px 12px;
    font-size: var(--t-sm);
    line-height: 1.5;
    color: var(--ink);
    border: 1px solid var(--line);
    background: var(--accent-soft, rgba(0, 0, 0, 0.04));
    overflow-wrap: break-word;
  }
  .monitor-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--s3, 16px);
    min-width: 0;
  }
  .monitor-disclaimer {
    max-width: 74ch;
    font-size: var(--t-xs);
    line-height: 1.5;
    color: var(--muted);
    overflow-wrap: break-word;
  }
</style>
