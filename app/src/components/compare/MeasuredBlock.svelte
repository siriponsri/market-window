<script lang="ts">
  import { H2H_SUMMARY } from "../../lib/compare/h2hSummary.ts";
  import { formatDay } from "../../lib/dates.ts";
  import type { Key } from "../../lib/i18n.ts";
  import { tr, ui } from "../../lib/state.svelte.ts";

  type ListName = "patents" | "andaHolders" | "recruitingTrials";

  const lists: { id: ListName; label: Key }[] = [
    { id: "patents", label: "cmpListPatents" },
    { id: "andaHolders", label: "cmpListAnda" },
    { id: "recruitingTrials", label: "cmpListTrials" },
  ];

  const limitationKeys: Key[] = [
    "cmpLim1",
    "cmpLim2",
    "cmpLim3",
    "cmpLim4",
    "cmpLim5",
    "cmpLim6",
    "cmpLim7",
  ];

  const evidenceBase = "https://github.com/siriponsri/market-window/blob/product/live-1/docs/evidence/";
  const links: { key: Key; href: string }[] = [
    { key: "cmpLinkDeclaration", href: `${evidenceBase}H2H-CHATBOT-DECLARATION.md` },
    { key: "cmpLinkResults", href: `${evidenceBase}H2H-CHATBOT-RESULTS.md` },
    { key: "cmpLinkTranscript", href: `${evidenceBase}h2h/TRANSCRIPT.md` },
  ];

  const rows = $derived(
    H2H_SUMMARY.perModel.flatMap((model) =>
      lists.map((list) => ({
        model: model.model,
        listId: list.id,
        listLabel: tr(list.label),
        ...model[list.id],
      })),
    ),
  );

  const gpt = H2H_SUMMARY.perModel[0];
  const claude = H2H_SUMMARY.perModel[1];
  const plainVars = {
    drugs: H2H_SUMMARY.groundTruth.drugs,
    patents: H2H_SUMMARY.groundTruth.patents,
    holders: H2H_SUMMARY.groundTruth.andaHolders,
    trials: H2H_SUMMARY.groundTruth.recruitingTrials,
    gptUnknown: gpt ? gpt.patents.notAnswered + gpt.andaHolders.notAnswered + gpt.recruitingTrials.notAnswered : 0,
    claudeHolderAnswered: claude?.andaHolders.answered ?? 0,
  };

  function pct(value: number | null): string {
    return value === null ? tr("cmpNotApplicable") : `${(value * 100).toFixed(1)}%`;
  }
</script>

<section class="panel live-panel cmp-panel" aria-labelledby="cmp-measured-h" data-testid="cmp-measured">
  <div class="panel-head">
    <h2 id="cmp-measured-h">{tr("cmpMeasuredHeading")}</h2>
  </div>
  <div class="panel-body">
    <div class="cmp-meta">
      <p>{tr("cmpRunDate", { date: formatDay(H2H_SUMMARY.runDate, ui.lang) })}</p>
      <p>
        {tr("cmpModelsLabel")}
        {#each H2H_SUMMARY.models as model, index (model)}
          {#if index > 0}, {/if}<span class="cmp-model" lang="en">{model}</span>
        {/each}
      </p>
      <p>{tr("cmpSpend", {
        spend: H2H_SUMMARY.totalSpendUsd.toFixed(6),
        completed: H2H_SUMMARY.completedCalls,
        planned: H2H_SUMMARY.plannedCalls,
      })}</p>
      <p>{tr("cmpGroundTruth", {
        drugs: H2H_SUMMARY.groundTruth.drugs,
        patents: H2H_SUMMARY.groundTruth.patents,
        holders: H2H_SUMMARY.groundTruth.andaHolders,
        trials: H2H_SUMMARY.groundTruth.recruitingTrials,
      })}</p>
    </div>

    <details class="more cmp-drugs">
      <summary>{tr("cmpDrugsSummary", { n: H2H_SUMMARY.drugs.length })}</summary>
      <p class="cmp-drug-list" lang="en">{H2H_SUMMARY.drugs.join(", ")}</p>
    </details>

    <!-- svelte-ignore a11y_no_noninteractive_tabindex: keyboard access to the horizontally scrolling table -->
    <div class="tablewrap cmp-tablewrap" role="region" aria-label={tr("cmpMeasuredTableCaption")} tabindex="0">
      <table class="cmp-table cmp-table-measured">
        <caption class="cmp-caption">{tr("cmpMeasuredTableCaption")}</caption>
        <colgroup>
          <col style="width: 24%" />
          <col style="width: 17%" />
          <col style="width: 9%" />
          <col style="width: 10%" />
          <col style="width: 9%" />
          <col style="width: 10%" />
          <col style="width: 10%" />
          <col style="width: 11%" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">{tr("cmpColModel")}</th>
            <th scope="col">{tr("cmpColList")}</th>
            <th scope="col" class="num">{tr("cmpColAnswered")}</th>
            <th scope="col" class="num">{tr("cmpColNotAnswered")}</th>
            <th scope="col" class="num">{tr("cmpColStated")}</th>
            <th scope="col" class="num">{tr("cmpColMatchedCorrect")}</th>
            <th scope="col" class="num">{tr("cmpColPrecision")}</th>
            <th scope="col" class="num">{tr("cmpColRecall")}</th>
          </tr>
        </thead>
        <tbody>
          {#each rows as row (`${row.model}-${row.listId}`)}
            <tr>
              <td><span class="cmp-model" lang="en">{row.model}</span></td>
              <td>{row.listLabel}</td>
              <td class="num">{row.answered}</td>
              <td class="num">{row.notAnswered}</td>
              <td class="num">{row.statedUnique}</td>
              <td class="num">{row.matchedOrCorrect}</td>
              <td class="num">{pct(row.precision)}</td>
              <td class="num">{pct(row.recall)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <div class="cmp-reading">
      <h3>{tr("cmpReadingHeading")}</h3>
      <p>{tr("cmpReadingBody", plainVars)}</p>
    </div>

    <div class="cmp-reading">
      <h3>{tr("cmpLimitsHeading")}</h3>
      <ul class="cmp-limits">
        {#each limitationKeys as key (`${key}-${ui.lang}`)}
          <li>{key === "cmpLim3" ? tr(key, { date: formatDay(H2H_SUMMARY.openFdaExportDate, ui.lang) }) : tr(key)}</li>
        {/each}
      </ul>
    </div>

    <h3 class="cmp-links-heading">{tr("cmpEvidenceLinksHeading")}</h3>
    <ul class="cmp-links">
      {#each links as link (link.key)}
        <li>
          <a href={link.href} target="_blank" rel="noopener noreferrer">{tr(link.key)}</a>
        </li>
      {/each}
    </ul>
  </div>
</section>
