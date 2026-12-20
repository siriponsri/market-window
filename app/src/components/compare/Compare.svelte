<script lang="ts">
  import PageHeader from "../PageHeader.svelte";
  import ComparisonTable from "./ComparisonTable.svelte";
  import MeasuredBlock from "./MeasuredBlock.svelte";
  import AnswerChecker from "./AnswerChecker.svelte";
  import { tr } from "../../lib/state.svelte.ts";
</script>

<PageHeader title={tr("cmpTitle")} />

<div class="live-page cmp-page" data-testid="cmp-page">
  <section class="cmp-intro" aria-labelledby="cmp-intro-h">
    <h2 id="cmp-intro-h">{tr("cmpIntroHeading")}</h2>
    <p class="lede">{tr("cmpIntroBody")}</p>
    <p class="small">{tr("cmpIntroNotice")}</p>
  </section>

  <ComparisonTable />
  <MeasuredBlock />
  <AnswerChecker />
</div>
