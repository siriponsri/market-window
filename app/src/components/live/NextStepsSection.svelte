<script lang="ts">
  import type { Key } from "../../lib/i18n.ts";
  import { tr } from "../../lib/state.svelte.ts";

  const ITEMS: { id: string; key: Key }[] = [
    { id: "patent-family", key: "liveNextVerifyPatents" },
    { id: "thai-registration", key: "liveNextThaiRegistration" },
    { id: "counsel", key: "liveNextAskCounsel" },
  ];
  let done = $state<Record<string, boolean>>({ "patent-family": false, "thai-registration": false, counsel: false });
</script>

<section class="panel live-panel" data-testid="live-next" aria-labelledby="live-next-h">
  <div class="panel-head">
    <h2 id="live-next-h">{tr("liveSectionNext")}</h2>
  </div>
  <div class="panel-body">
    <ul class="live-checklist">
      {#each ITEMS as item (item.id)}
        <li>
          <label for={`live-check-${item.id}`}>
            <input id={`live-check-${item.id}`} type="checkbox" bind:checked={done[item.id]} />
            <span>{tr(item.key)}</span>
          </label>
        </li>
      {/each}
    </ul>
    <p class="live-decision">
      <svg class="icon" aria-hidden="true"><use href="#i-fto"/></svg>
      <span>{tr("liveDecisionNotice")}</span>
    </p>
  </div>
</section>
