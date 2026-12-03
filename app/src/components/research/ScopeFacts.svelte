<script lang="ts">
  import type { Scope } from "../../lib/research/index.ts";
  import { formatDay } from "../../lib/dates.ts";
  import { tr, ui } from "../../lib/state.svelte.ts";

  // The scope of one evidence group: endpoint, geography, presentation, exposure, event period and
  // dates. Scope text is source text and is shown as supplied. A missing date says so in words.
  // The compact form (trust summary) leaves out the dates that the group panel repeats in full.
  let { scope, compact = false }: { scope: Scope | null; compact?: boolean } = $props();

  const none = () => tr("metaNone");
  const text = (value: string | null) => value ?? none();
  const day = (iso: string | null) => (iso ? formatDay(iso, ui.lang) : none());
</script>

{#if scope}
  <dl class="rp-scope">
    <div><dt>{tr("rpEndpoint")}</dt><dd>{text(scope.endpoint)}</dd></div>
    <div><dt>{tr("rpGeography")}</dt><dd>{text(scope.geography)}</dd></div>
    <div><dt>{tr("rpPresentation")}</dt><dd>{text(scope.presentation)}</dd></div>
    <div><dt>{tr("rpExposure")}</dt><dd>{text(scope.exposure)}</dd></div>
    <div><dt>{tr("rpEventPeriod")}</dt><dd>{text(scope.eventPeriod)}</dd></div>
    {#if !compact}
      <div><dt>{tr("rpAvailableOn")}</dt><dd>{day(scope.availableOn)}</dd></div>
      <div><dt>{tr("rpCutoff")}</dt><dd>{day(scope.cutoff)}</dd></div>
      <div><dt>{tr("rpRetrievedOn")}</dt><dd>{day(scope.retrievedOn)}</dd></div>
    {/if}
  </dl>
{:else}
  <p class="small">{tr("rpNoScope")}</p>
{/if}
