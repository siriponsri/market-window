<script lang="ts">
  import { tr } from "../../lib/state.svelte.ts";

  const rows = [
    { task: "cmpT1Task", market: "cmpT1Market", chatbot: "cmpT1Chatbot", evidence: "cmpT1Evidence" },
    { task: "cmpT2Task", market: "cmpT2Market", chatbot: "cmpT2Chatbot", evidence: "cmpT2Evidence" },
    { task: "cmpT3Task", market: "cmpT3Market", chatbot: "cmpT3Chatbot", evidence: "cmpT3Evidence" },
    { task: "cmpT4Task", market: "cmpT4Market", chatbot: "cmpT4Chatbot", evidence: "cmpT4Evidence" },
    { task: "cmpT5Task", market: "cmpT5Market", chatbot: "cmpT5Chatbot", evidence: "cmpT5Evidence" },
    { task: "cmpT6Task", market: "cmpT6Market", chatbot: "cmpT6Chatbot", evidence: "cmpT6Evidence" },
    { task: "cmpT7Task", market: "cmpT7Market", chatbot: "cmpT7Chatbot", evidence: "cmpT7Evidence" },
  ] as const;
</script>

<section class="panel live-panel cmp-panel" aria-labelledby="cmp-compare-h" data-testid="cmp-compare">
  <div class="panel-head">
    <h2 id="cmp-compare-h">{tr("cmpCompareHeading")}</h2>
  </div>
  <div class="panel-body">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex: keyboard access to the horizontally scrolling table -->
    <div class="tablewrap cmp-tablewrap" role="region" aria-label={tr("cmpCompareHeading")} tabindex="0">
      <table class="cmp-table cmp-table-compare">
        <caption class="cmp-caption">{tr("cmpCompareCaption")}</caption>
        <colgroup>
          <col style="width: 20%" />
          <col style="width: 26%" />
          <col style="width: 30%" />
          <col style="width: 24%" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">{tr("cmpColTask")}</th>
            <th scope="col">{tr("cmpColMarket")}</th>
            <th scope="col">{tr("cmpColChatbot")}</th>
            <th scope="col">{tr("cmpColEvidence")}</th>
          </tr>
        </thead>
        <tbody>
          {#each rows as row (row.task)}
            <tr>
              <th scope="row">{tr(row.task)}</th>
              <td>{tr(row.market)}</td>
              <td>{tr(row.chatbot)}</td>
              <td>{tr(row.evidence)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>
</section>
