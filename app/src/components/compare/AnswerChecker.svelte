<script lang="ts">
  import { resolveIngredientChoices } from "../../lib/liveDossier.ts";
  import { formatDay } from "../../lib/dates.ts";
  import { formatFetchTime, humaniseCode, trialStatusKey } from "../../lib/liveDossier.ts";
  import type { RxNavIngredient } from "../../lib/live/index.ts";
  import { runAnswerCheck, type CheckReport, type CheckRow } from "../../lib/compare/checker.ts";
  import { tr, ui } from "../../lib/state.svelte.ts";
  import LiveError from "../live/LiveError.svelte";
  import EnvelopeNotices from "../live/EnvelopeNotices.svelte";

  let ingredientQuery = $state("");
  let resolvedIngredient = $state<RxNavIngredient | null>(null);
  let choices = $state<RxNavIngredient[]>([]);
  let resolving = $state(false);
  let resolveError = $state("");
  let answer = $state("");
  let checking = $state(false);
  let checkError = $state("");
  let report = $state<CheckReport | null>(null);

  let resolveSeq = 0;
  let checkSeq = 0;

  function invalidateIngredient() {
    resolveSeq += 1;
    resolvedIngredient = null;
    choices = [];
    resolveError = "";
    report = null;
    checkError = "";
  }

  function chooseIngredient(choice: RxNavIngredient) {
    resolvedIngredient = choice;
    choices = [];
    resolveError = "";
  }

  async function resolveTyped(): Promise<RxNavIngredient | null> {
    const typed = ingredientQuery.trim();
    if (!typed) {
      resolveError = tr("cmpIngredientRequired");
      return null;
    }
    const mine = ++resolveSeq;
    resolving = true;
    resolveError = "";
    choices = [];
    try {
      const result = await resolveIngredientChoices(typed);
      if (mine !== resolveSeq) return null;
      resolving = false;
      if (result.ingredients.length === 1) {
        resolvedIngredient = result.ingredients[0];
        return result.ingredients[0];
      }
      if (result.ingredients.length > 1) {
        choices = result.ingredients.slice(0, 5);
        resolveError = "";
        return null;
      }
      if (result.envelope.retryAfterSeconds !== undefined) {
        resolveError = tr("liveRateLimited", { n: result.envelope.retryAfterSeconds });
      } else if (result.envelope.error) {
        resolveError = `${tr("liveSearchError")} ${result.envelope.error}`;
      } else {
        resolveError = tr("liveSearchNoMatch", { q: typed });
      }
      return null;
    } catch (error) {
      if (mine !== resolveSeq) return null;
      resolving = false;
      resolveError = `${tr("liveSearchError")} ${error instanceof Error ? error.message : String(error)}`;
      return null;
    }
  }

  async function resolveOnly() {
    if (resolving || checking) return;
    const resolved = await resolveTyped();
    if (resolved) report = null;
  }

  async function check() {
    if (checking || resolving) return;
    if (!answer.trim()) {
      checkError = tr("cmpAnswerRequired");
      return;
    }
    checkError = "";
    report = null;
    checking = true;
    try {
      let ingredient = resolvedIngredient;
      if (!ingredient) ingredient = await resolveTyped();
      if (!ingredient) {
        checking = false;
        return;
      }
      const mine = ++checkSeq;
      const result = await runAnswerCheck(ingredient.name, answer);
      if (mine !== checkSeq) return;
      report = result;
      checking = false;
    } catch (error) {
      checking = false;
      checkError = `${tr("cmpCheckError")} ${error instanceof Error ? error.message : String(error)}`;
    }
  }

  function retry() {
    void check();
  }

  function claimText(row: CheckRow): string {
    if (row.kind === "patent") return row.patentNumber;
    if (row.kind === "expiry") return tr("cmpClaimExpiry", { date: formatDay(row.statedDate, ui.lang) });
    if (row.kind === "trial") return row.nctId;
    return row.rawName;
  }

  function statusText(row: CheckRow): string {
    if (row.kind === "patent") {
      if (row.status === "listed-this") return tr("cmpPatentListedThis");
      if (row.status === "listed-other") return tr("cmpPatentListedOther");
      if (row.status === "not-found") return tr("cmpPatentNotFound");
      return tr("cmpStatusError");
    }
    if (row.kind === "expiry") {
      return row.status === "exact" ? tr("cmpExpiryExact") : tr("cmpExpiryDifferent");
    }
    if (row.kind === "trial") {
      if (row.status === "recruiting-this") return tr("cmpTrialRecruitingThis");
      if (row.status === "exists-other") return tr("cmpTrialExistsOther");
      if (row.status === "not-found") return tr("cmpTrialNotFound");
      return tr("cmpStatusError");
    }
    if (row.status === "matched") return tr("cmpCompanyMatched");
    if (row.status === "not-matched") return tr("cmpCompanyNotMatched");
    return tr("cmpStatusError");
  }

  function trialStatusText(raw: string): string {
    const key = trialStatusKey(raw);
    return key ? tr(key) : humaniseCode(raw);
  }

  function detailText(row: CheckRow): string {
    if (row.kind === "patent") {
      if (row.status === "listed-other") {
        return row.otherIngredients.length > 0
          ? tr("cmpPatentOtherFor", { list: row.otherIngredients.join(", ") })
          : tr("cmpPatentOtherUnknown");
      }
      return "";
    }
    if (row.kind === "expiry") {
      return tr("cmpListedDates", {
        dates: row.listedDates.map((date) => formatDay(date, ui.lang)).join(", "),
      });
    }
    if (row.kind === "trial") {
      if (row.status === "error") return "";
      const status = trialStatusText(row.trialStatus);
      if (row.status === "recruiting-this") return tr("cmpTrialOfficialStatus", { status });
      if (row.status === "exists-other") {
        return tr("cmpTrialDetailOther", {
          status,
          ingredient: row.listsIngredient ? tr("rpYes") : tr("rpNo"),
        });
      }
      return tr("cmpTrialNotFoundDetail");
    }
    if (row.status === "error") return "";
    if (row.status === "matched") return tr("cmpCompanyMatchedAs", { names: row.matchedSponsors.join("; ") });
    return row.sponsorCount === 0
      ? tr("cmpCompanyNoSponsors")
      : tr("cmpCompanyNotAmong", { n: row.sponsorCount });
  }
</script>

<section class="panel live-panel cmp-panel" aria-labelledby="cmp-checker-h" data-testid="cmp-checker">
  <div class="panel-head">
    <h2 id="cmp-checker-h">{tr("cmpCheckerHeading")}</h2>
  </div>
  <div class="panel-body cmp-checker-body">
    <p class="lede">{tr("cmpCheckerLede")}</p>

    <div class="cmp-form">
      <div class="cmp-ingredient-row">
        <div class="cmp-field">
          <label for="cmp-ingredient">{tr("cmpIngredientLabel")}</label>
          <input
            id="cmp-ingredient"
            type="text"
            autocomplete="off"
            spellcheck="false"
            placeholder={tr("cmpIngredientPlaceholder")}
            aria-describedby="cmp-ingredient-hint"
            bind:value={ingredientQuery}
            oninput={invalidateIngredient}
          />
        </div>
        <button
          type="button"
          class="btn btn-2"
          onclick={() => void resolveOnly()}
          disabled={resolving || checking || !ingredientQuery.trim()}
        >
          {tr("cmpResolveIngredient")}
        </button>
      </div>
      <p class="small" id="cmp-ingredient-hint">{tr("cmpIngredientHint")}</p>
      {#if resolvedIngredient}
        <p class="cmp-resolved" role="status">
          <b>{tr("cmpResolvedLabel")}</b>
          <span lang="en">{resolvedIngredient.name}</span>
          <span class="live-pick-id">RxCUI {resolvedIngredient.rxcui}</span>
        </p>
      {/if}
      {#if resolving}
        <p class="small" role="status">{tr("liveSearching")}</p>
      {/if}
      {#if resolveError}
        <p class="field-msg" role="alert">
          <svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>
          <span>{resolveError}</span>
        </p>
      {/if}
      {#if choices.length > 0}
        <div class="live-pick cmp-pick" role="group" aria-labelledby="cmp-pick-title">
          <p class="live-pick-title" id="cmp-pick-title">{tr("liveSearchPickTitle")}</p>
          <ul class="live-pick-list">
            {#each choices as choice (choice.rxcui)}
              <li>
                <button type="button" onclick={() => chooseIngredient(choice)}>
                  <span lang="en">{choice.name}</span>
                  <span class="live-pick-id">RxCUI {choice.rxcui}</span>
                </button>
              </li>
            {/each}
          </ul>
        </div>
      {/if}
    </div>

    <div class="cmp-field">
      <label for="cmp-answer">{tr("cmpAnswerLabel")}</label>
      <textarea
        id="cmp-answer"
        rows="8"
        spellcheck="false"
        placeholder={tr("cmpAnswerPlaceholder")}
        aria-describedby="cmp-answer-hint"
        bind:value={answer}
      ></textarea>
      <p class="small" id="cmp-answer-hint">{tr("cmpAnswerHint")}</p>
    </div>

    <div class="cmp-actions">
      <button
        type="button"
        class="btn"
        onclick={() => void check()}
        disabled={checking || resolving || !answer.trim() || !ingredientQuery.trim()}
      >
        {tr("cmpCheckButton")}
      </button>
      {#if checking}
        <p class="small" role="status">{tr("cmpChecking")}</p>
      {/if}
    </div>
    {#if checkError}
      <p class="field-msg" role="alert">
        <svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>
        <span>{checkError}</span>
      </p>
    {/if}

    {#if report}
      <div class="cmp-extract" role="status">
        <p>{tr("cmpExtractedSummary", {
          patents: report.extraction.patents.length,
          ncts: report.extraction.ncts.length,
          companies: report.extraction.companies.length,
        })}</p>
        {#if report.extraction.companiesSource === "none"}
          <p class="small">{tr("cmpCompaniesSkipped")}</p>
        {/if}
      </div>

      {#if report.notices.length > 0}
        <div class="cmp-notices" data-testid="cmp-notices">
          {#each report.notices as notice, index (`${notice.kind}-${notice.env.url}-${index}`)}
            {#if notice.kind === "error"}
              <LiveError env={notice.env} onRetry={retry} />
            {:else}
              <EnvelopeNotices env={notice.env} shown={notice.shown} total={notice.total} onRetry={retry} />
            {/if}
          {/each}
        </div>
      {/if}

      {#if report.rows.length > 0}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex: keyboard access to the horizontally scrolling table -->
        <div class="tablewrap cmp-tablewrap" role="region" aria-label={tr("cmpResultsCaption")} tabindex="0">
          <table class="cmp-table cmp-table-results" data-testid="cmp-results">
            <caption class="cmp-caption">{tr("cmpResultsCaption")}</caption>
            <colgroup>
              <col style="width: 22%" />
              <col style="width: 40%" />
              <col style="width: 38%" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">{tr("cmpColClaim")}</th>
                <th scope="col">{tr("cmpColResult")}</th>
                <th scope="col">{tr("cmpColRecord")}</th>
              </tr>
            </thead>
            <tbody>
              {#each report.rows as row, index (row.id + "-" + index)}
                <tr data-kind={row.kind} data-status={row.status}>
                  <td class="cmp-claim">{claimText(row)}</td>
                  <td>
                    <strong class="cmp-status">{statusText(row)}</strong>
                    {#if detailText(row)}
                      <span class="cmp-detail">{detailText(row)}</span>
                    {/if}
                  </td>
                  <td class="cmp-record">
                    <a href={row.linkUrl} target="_blank" rel="noopener noreferrer">{tr("cmpOpenRecord")}</a>
                    <span class="cmp-record-source" lang="en">{row.sourceLabel}</span>
                    <span class="cmp-fetch">{tr("liveFetchedAt", { time: formatFetchTime(row.fetchedAt, ui.lang) })}</span>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <p class="live-empty" role="status">{tr("cmpNothingToCheck")}</p>
      {/if}
    {/if}
  </div>
</section>
