<script lang="ts">
  import { tr } from "../../lib/state.svelte.ts";
  import type { Pane } from "../../lib/research/index.ts";
  import { traceNumber, type Group } from "./model.ts";
  import { groupTitle, questionText } from "./labels.ts";
  import ScopeFacts from "./ScopeFacts.svelte";
  import CiteButton from "./CiteButton.svelte";

  // Plain-language trust summary, one block per evidence group: what the evidence covers,
  // its main limitation and the next question. No chip counts and no scores.
  let { groups, pane }: { groups: Group[]; pane: Pane } = $props();
</script>

<section class="panel rp-panel" aria-labelledby="rp-sum-h">
  <div class="panel-head">
    <h2 id="rp-sum-h">{tr("rpSummaryTitle")}</h2>
    <span class="panel-meta">{tr("rpSummaryMeta")}</span>
  </div>
  <div class="panel-body">
    {#each groups as group, i (i)}
      <div class="rp-sum">
        <h3>{groupTitle(group.scope, group.kind)}</h3>
        <ScopeFacts scope={group.scope} compact />
        <dl class="rp-sum-rows">
          <div>
            <dt>{tr("rpLimitation")}</dt>
            <dd>{group.scope?.limitation || tr("rpNoLimitation")}</dd>
          </div>
          <div>
            <dt>{tr("rpNextQuestion")}</dt>
            <dd class="rp-question">
              <span>{questionText(group.question)}</span>
              {#if group.question.item}
                {#if group.question.owner}<span class="small">{tr("rpOwner", { owner: group.question.owner })}</span>{:else}<span class="small">{tr("rpOwnerNone")}</span>{/if}
                <CiteButton fieldId={group.question.item.field.id} label={group.question.item.field.label} trace={group.question.item.trace} number={traceNumber(pane, group.question.item.field.traceId)} />
              {/if}
            </dd>
          </div>
        </dl>
      </div>
    {/each}
  </div>
</section>
