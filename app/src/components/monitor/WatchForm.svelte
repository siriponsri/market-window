<script lang="ts">
  import { t, weekdayKey } from "../../lib/strings/monitor.ts";
  import { validateWatchForm, type MonitorFrequency } from "../../lib/monitor.ts";

  let {
    maxActive = 10,
    activeCount = 0,
    addPerIp = 2,
    ttlDays = 30,
    onAdd,
  }: {
    maxActive?: number;
    activeCount?: number;
    addPerIp?: number;
    ttlDays?: number;
    onAdd: (value: { ingredient: string; frequency: MonitorFrequency; weekday: number | null }) => Promise<{ ok: boolean; existing?: boolean; message?: string }>;
  } = $props();

  let ingredient = $state("");
  let frequency = $state<MonitorFrequency>("daily");
  let weekday = $state(0);
  let error = $state("");
  let message = $state("");
  let adding = $state(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (adding) return;
    error = "";
    message = "";
    const checked = validateWatchForm({ ingredient, frequency, weekday: frequency === "weekly" ? weekday : null });
    if (!checked.ok) {
      error = t(checked.errorKey);
      return;
    }
    adding = true;
    try {
      const result = await onAdd(checked.value);
      if (result.ok) {
        message = result.existing ? t("monDuplicate") : t("monAdded");
        ingredient = "";
      } else {
        error = result.message || t("monErrAddFailed", { message: "" });
      }
    } finally {
      adding = false;
    }
  }
</script>

<section class="panel mon-panel" aria-labelledby="mon-add-h" data-testid="monitor-form">
  <div class="panel-head">
    <h2 id="mon-add-h">{t("monAddHeading")}</h2>
  </div>
  <div class="panel-body">
    <form class="mon-form" onsubmit={submit} novalidate>
      <div class="mon-field mon-name">
        <label for="mon-ingredient">{t("monIngredientLabel")}</label>
        <input
          id="mon-ingredient"
          name="ingredient"
          type="text"
          autocomplete="off"
          maxlength="80"
          placeholder={t("monIngredientPlaceholder")}
          bind:value={ingredient}
          aria-invalid={error && !ingredient.trim() ? "true" : undefined}
        />
      </div>
      <fieldset class="mon-field mon-frequency">
        <legend>{t("monFrequencyLabel")}</legend>
        <label class="mon-radio">
          <input type="radio" name="frequency" value="daily" bind:group={frequency} />
          <span>{t("monDaily")}</span>
        </label>
        <label class="mon-radio">
          <input type="radio" name="frequency" value="weekly" bind:group={frequency} />
          <span>{t("monWeekly")}</span>
        </label>
      </fieldset>
      {#if frequency === "weekly"}
        <div class="mon-field">
          <label for="mon-weekday">{t("monWeekdayLabel")}</label>
          <select id="mon-weekday" name="weekday" bind:value={weekday}>
            {#each [0, 1, 2, 3, 4, 5, 6] as day (day)}
              <option value={day}>{t(weekdayKey(day))}</option>
            {/each}
          </select>
        </div>
      {/if}
      <button type="submit" class="btn btn-1 mon-submit" disabled={adding} data-testid="monitor-add">
        {adding ? t("monAdding") : t("monAdd")}
      </button>
    </form>
    <p class="mon-limitline">
      <span class="mon-schedule" data-testid="monitor-schedule">{frequency === "daily" ? t("monDailyAt") : t("monWeekdayOn", { day: t(weekdayKey(weekday)) })}</span>
      <span class="mon-active" data-testid="monitor-active-count">{t("monActiveCount", { active: activeCount, maxActive })}</span>
      <span class="mon-limits" data-testid="monitor-limits">{t("monLimits", { maxActive, addPerIp, ttlDays })}</span>
    </p>
    {#if error}
      <p class="mon-error" role="alert" data-testid="monitor-form-error">{error}</p>
    {/if}
    {#if message}
      <p class="mon-ok" role="status" data-testid="monitor-form-message">{message}</p>
    {/if}
  </div>
</section>

<style>
  .mon-form {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--s4) var(--s5);
  }
  .mon-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    border: 0;
    padding: 0;
    margin: 0;
  }
  .mon-name { flex: 1 1 18rem; }
  .mon-field label,
  .mon-field legend {
    font-size: var(--t-sm);
    font-weight: 600;
    color: var(--ink);
  }
  .mon-field input[type="text"],
  .mon-field select {
    width: 100%;
    min-height: 48px;
    padding: 8px 14px;
    font: inherit;
    color: var(--ink);
    background: var(--surface, transparent);
    border: 1px solid var(--ctl, var(--line));
    border-radius: var(--r-control, 10px);
  }
  .mon-field select { min-width: 9rem; }
  .mon-frequency {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--s4);
  }
  /* A floated legend takes part in the flex row, so its label lines up with the other fields. */
  .mon-frequency legend { float: left; width: 100%; padding: 0; margin-bottom: 6px; }
  .mon-field .mon-radio {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 48px;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
  }
  .mon-submit { min-height: 48px; padding-inline: 22px; white-space: nowrap; }
  .mon-limitline {
    display: flex;
    flex-wrap: wrap;
    gap: 2px var(--s5);
    margin: 0;
    font-size: var(--t-sm);
    line-height: 1.6;
    color: var(--muted);
  }
  .mon-limitline span { min-width: 0; overflow-wrap: break-word; }
  .mon-active { font-weight: 600; color: var(--ink); }
  .mon-error {
    font-size: var(--t-sm);
    color: var(--danger, #a4262c);
    overflow-wrap: break-word;
  }
  .mon-ok {
    font-size: var(--t-sm);
    font-weight: 600;
    color: var(--head);
    overflow-wrap: break-word;
  }
  @media (min-width: 1101px) { .mon-form { flex-wrap: nowrap; } }
  @media (max-width: 640px) {
    .mon-field, .mon-submit { width: 100%; }
    .mon-name { flex-basis: 100%; }
  }
</style>
