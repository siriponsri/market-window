<script lang="ts">
  import type { Envelope } from "../../lib/live/index.ts";
  import {
    estimateAtMedian,
    fetchThaiPrices,
    findThaiPriceCandidates,
    shortHash,
    type ThaiPriceData,
    type ThaiPriceRow,
  } from "../../lib/live/thaiPrice.ts";
  import { t3b } from "../../lib/strings/live3b.ts";
  import { ui } from "../../lib/state.svelte.ts";
  import LiveSkeleton from "./LiveSkeleton.svelte";
  import LiveError from "./LiveError.svelte";

  let { ingredient }: { ingredient: string } = $props();

  let env = $state<Envelope<ThaiPriceData> | null>(null);
  let loading = $state(true);
  let retryTick = $state(0);
  let selectedId = $state("");
  let quantity = $state("");
  let seq = 0;

  async function load(mine: number) {
    loading = true;
    const result = await fetchThaiPrices();
    if (mine !== seq) return;
    env = result;
    loading = false;
  }

  // Refetch and clear the user's confirmation whenever the ingredient changes or Retry is pressed.
  $effect(() => {
    const name = ingredient;
    void retryTick;
    const mine = ++seq;
    env = null;
    selectedId = "";
    quantity = "";
    loading = true;
    void load(mine);
    return () => {
      if (seq === mine) seq += 1;
    };
  });

  const data = $derived(env?.data ?? null);
  const rows = $derived(data?.rows ?? []);
  const candidates = $derived(findThaiPriceCandidates(ingredient, rows));
  // Common ingredients have dozens of presentations; show the best matches first on small screens.
  const INITIAL_ROWS = 10;
  let showAll = $state(false);
  const visibleCandidates = $derived(
    showAll ? candidates : candidates.filter((candidate, index) => index < INITIAL_ROWS || candidate.row.id === selectedId),
  );
  const selectedCandidate = $derived(candidates.find((candidate) => candidate.row.id === selectedId) ?? null);
  const selected = $derived(selectedCandidate?.row ?? null);
  const parsedQty = $derived.by(() => {
    const text = quantity.trim().replace(/,/g, "");
    if (!text) return null;
    const value = Number(text);
    return Number.isFinite(value) && value > 0 ? value : null;
  });
  const estimate = $derived(
    selected && parsedQty !== null ? estimateAtMedian(parsedQty, selected.priceThb) : null,
  );
  const hash = $derived(data ? shortHash(data.source.sourceSha256) : "");

  function retry() {
    retryTick += 1;
  }

  function formatNumber(value: number, minFraction = 0, maxFraction = 2): string {
    return new Intl.NumberFormat(ui.lang === "th" ? "th-TH" : "en-US", {
      minimumFractionDigits: minFraction,
      maximumFractionDigits: maxFraction,
    }).format(value);
  }

  function formatMoney(value: number): string {
    return formatNumber(value, 2, 2);
  }

  function strengthText(row: ThaiPriceRow): string {
    if (row.strength) return row.strength;
    return row.raw?.strength ?? row.raw?.dosageForm ?? "";
  }

  function productLabel(row: ThaiPriceRow): string {
    const parts = [row.nameEn];
    const strength = strengthText(row);
    if (strength) parts.push(strength);
    if (row.dosageForm) parts.push(row.dosageForm);
    if (row.unit) parts.push(`(${row.unit})`);
    return parts.join(", ");
  }
</script>

<section class="panel live-panel" data-testid="live-thai-prices" aria-labelledby="live-thai-h">
  <div class="panel-head">
    <h2 id="live-thai-h">{t3b("thpTitle")}</h2>
  </div>
  <div class="panel-body">
    {#if loading}
      <LiveSkeleton rows={5} />
    {:else if !env || !data}
      {#if env}<LiveError {env} onRetry={retry} />{/if}
    {:else if candidates.length === 0}
      <p class="live-empty" role="status" data-testid="thp-empty">
        {t3b("thpEmpty", { ingredient })}
      </p>
      <p class="thp-hint">{t3b("thpEmptyHint")}</p>
      <p class="thp-source" data-testid="thp-source">
        {t3b("thpSourceLine", { date: t3b("thpAnnouncementDate"), hash })}
      </p>
    {:else}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex: keyboard access to the horizontally scrolling table -->
      <div class="thp-tablewrap twrap" role="region" aria-label={t3b("thpCaption", { ingredient })} tabindex="0">
        <table class="thp-table" data-testid="thp-table">
          <caption class="thp-caption">{t3b("thpCaption", { ingredient })}</caption>
          <thead>
            <tr>
              <th scope="col" class="thp-pick-head">{t3b("thpColConfirm")}</th>
              <th scope="col">{t3b("thpColName")}</th>
              <th scope="col">{t3b("thpColStrength")}</th>
              <th scope="col">{t3b("thpColForm")}</th>
              <th scope="col">{t3b("thpColUnit")}</th>
              <th scope="col" class="thp-num">{t3b("thpColPrice")}</th>
            </tr>
          </thead>
          <tbody>
            {#each visibleCandidates as candidate (candidate.row.id)}
              {@const row = candidate.row}
              <tr data-selected={selectedId === row.id ? "true" : "false"} data-testid="thp-row">
                <td class="thp-pick">
                  <input
                    type="radio"
                    name="thp-product"
                    value={row.id}
                    checked={selectedId === row.id}
                    aria-label={t3b("thpColConfirm")}
                    onchange={() => {
                      selectedId = row.id;
                    }}
                  />
                </td>
                <td class="thp-name">
                  <span lang="en">{row.nameEn}</span>
                  {#if row.nameTh}<span class="thp-sub" lang="th">{row.nameTh}</span>{/if}
                  {#if candidate.match === "combination"}
                    <span class="thp-sub">{t3b("thpCombination")}</span>
                  {/if}
                </td>
                <td>{strengthText(row) || t3b("thpNotStated")}</td>
                <td>{row.dosageForm || t3b("thpNotStated")}</td>
                <td>{row.unit || t3b("thpNotStated")}</td>
                <td class="thp-num">
                  {#if row.priceThb !== null}
                    {formatMoney(row.priceThb)}
                  {:else}
                    <span class="thp-noprice">{t3b("thpNoPriceShort")}</span>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      {#if candidates.length > INITIAL_ROWS}
        <button type="button" class="btn btn-2 btn-sm thp-more" aria-expanded={showAll} data-testid="thp-more" onclick={() => (showAll = !showAll)}>
          {showAll ? t3b("thpShowFewer") : t3b("thpShowAll", { n: candidates.length })}
        </button>
      {/if}
      <p class="thp-source" data-testid="thp-source">
        {t3b("thpSourceLine", { date: t3b("thpAnnouncementDate"), hash })}
      </p>
      <p class="thp-intro">{t3b("thpPriceVat")}</p>
      <p class="thp-hint" data-testid="thp-hint">{t3b("thpConfirmHint")}</p>

      {#if selected}
        <div class="thp-estimate" data-testid="thp-estimate">
          <p class="thp-selected">{t3b("thpSelected", { product: productLabel(selected) })}</p>
          {#if selected.priceThb === null}
            <p class="thp-note" role="status">{t3b("thpNoPrice")}</p>
            {#if selected.raw?.unit}
              <p class="thp-note">{t3b("thpRawNote", { text: selected.raw.unit })}</p>
            {/if}
          {:else}
            <div class="thp-qty">
              <label for="thp-qty">{t3b("thpQtyLabel")}</label>
              <input
                id="thp-qty"
                data-testid="thp-qty"
                type="number"
                min="0"
                step="any"
                inputmode="decimal"
                autocomplete="off"
                value={quantity}
                aria-describedby="thp-qty-hint"
                oninput={(event) => {
                  quantity = event.currentTarget.value;
                }}
              />
              <p id="thp-qty-hint" class="thp-hint">{t3b("thpQtyHint")}</p>
            </div>
            {#if estimate !== null && parsedQty !== null}
              <div class="thp-result" role="status" data-testid="thp-value">
                <p class="thp-result-label">{t3b("thpEstimateLabel")}</p>
                <p class="thp-result-value">{t3b("thpEstimateValue", { value: formatMoney(estimate) })}</p>
                <p class="thp-result-math">
                  {t3b("thpEstimateMath", {
                    qty: formatNumber(parsedQty, 0, 4),
                    price: formatMoney(selected.priceThb),
                    value: formatMoney(estimate),
                  })}
                </p>
              </div>
            {/if}
          {/if}
        </div>
      {/if}
    {/if}
  </div>
</section>

<style>
  .thp-more { margin-top: 12px; align-self: start; justify-self: start; }
  .thp-caption {
    caption-side: top;
    padding: 0 0 var(--s2);
    text-align: left;
    font-size: var(--t-sm);
    font-weight: 700;
    color: var(--ink-2);
  }
  .thp-tablewrap {
    max-width: 100%;
    min-width: 0;
    overflow-x: auto;
    border-top: 2px solid var(--head);
    border-bottom: 2px solid var(--head);
  }
  .thp-table {
    width: 100%;
    min-width: 680px;
    border-collapse: collapse;
    table-layout: auto;
  }
  .thp-table th,
  .thp-table td {
    padding: 10px 12px;
    text-align: left;
    vertical-align: top;
    font-size: var(--t-sm);
    line-height: 1.4;
    color: var(--ink);
    border-bottom: 1px solid var(--line);
    overflow-wrap: break-word;
  }
  .thp-table thead th {
    font-size: var(--t-xs);
    font-weight: 700;
    color: var(--muted);
    border-bottom: 1px solid var(--head);
    vertical-align: bottom;
  }
  .thp-table tbody tr:last-child td {
    border-bottom: 0;
  }
  .thp-table .thp-pick-head {
    width: 8.5rem;
    white-space: normal;
  }
  .thp-table .thp-pick {
    text-align: center;
  }
  .thp-pick input {
    width: 18px;
    height: 18px;
    margin: 2px 0 0;
    accent-color: var(--accent-fill);
    cursor: pointer;
  }
  .thp-name > span {
    display: block;
  }
  .thp-name > span:first-child {
    font-weight: 700;
    color: var(--head);
  }
  .thp-sub {
    margin-top: 2px;
    font-size: var(--t-xs);
    font-weight: 400;
    color: var(--muted);
  }
  .thp-table .thp-num {
    text-align: right;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .thp-table tbody tr[data-selected="true"] td {
    background: var(--surface-2);
  }
  .thp-noprice {
    color: var(--muted);
    white-space: normal;
  }
  .thp-source,
  .thp-intro,
  .thp-hint {
    max-width: 74ch;
    overflow-wrap: break-word;
  }
  .thp-source {
    margin-top: var(--s2);
    font-size: var(--t-sm);
    color: var(--muted);
  }
  .thp-intro {
    margin-top: var(--s3);
    font-size: var(--t-sm);
    color: var(--ink-2);
  }
  .thp-hint {
    margin-top: var(--s1);
    font-size: var(--t-xs);
    color: var(--muted);
  }
  .thp-estimate {
    display: grid;
    gap: var(--s2);
    max-width: 44rem;
    min-width: 0;
    margin-top: var(--s4);
    padding-top: var(--s3);
    border-top: 1px solid var(--line);
  }
  .thp-selected {
    font-size: var(--t-sm);
    font-weight: 700;
    color: var(--head);
    overflow-wrap: break-word;
  }
  .thp-qty {
    display: grid;
    gap: var(--s1);
    justify-items: start;
  }
  .thp-qty label {
    font-size: var(--t-sm);
    font-weight: 700;
    color: var(--head);
  }
  .thp-qty input {
    box-sizing: border-box;
    width: min(16rem, 100%);
    min-height: 40px;
    padding: 0 var(--s3);
    border: 1.5px solid var(--ctl);
    border-radius: var(--r-control);
    background: var(--surface);
    color: var(--ink);
    font-size: var(--t-md);
    font-variant-numeric: tabular-nums;
  }
  .thp-qty input:focus-visible {
    outline: 2px solid var(--accent-fill);
    outline-offset: 1px;
  }
  .thp-result {
    display: grid;
    gap: 4px;
    padding: var(--s3) var(--s4);
    border-radius: var(--r-control);
    background: var(--surface-2);
  }
  .thp-result-label {
    font-size: var(--t-sm);
    font-weight: 600;
    color: var(--ink-2);
  }
  .thp-result-value {
    font-size: var(--t-xl);
    font-weight: 700;
    line-height: 1.2;
    color: var(--link);
    font-variant-numeric: tabular-nums;
  }
  .thp-result-math {
    font-size: var(--t-xs);
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .thp-note {
    font-size: var(--t-sm);
    color: var(--ink-2);
    overflow-wrap: break-word;
  }
  @media (max-width: 640px) {
    .thp-table {
      min-width: 560px;
    }
    .thp-table th,
    .thp-table td {
      padding: 8px 10px;
    }
    .thp-result {
      padding: var(--s3);
    }
  }
  @media print {
    .thp-tablewrap {
      overflow: visible;
    }
    .thp-table {
      min-width: 0;
    }
    .thp-result {
      border: 1px solid var(--ink);
      background: var(--surface);
    }
  }
</style>
