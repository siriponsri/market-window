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
      <div class="mon-field">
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
      <p class="mon-schedule" data-testid="monitor-schedule">
        {frequency === "daily" ? t("monDailyAt") : t("monWeekdayOn", { day: t(weekdayKey(weekday)) })}
      </p>
      <button type="submit" class="btn btn-1 mon-submit" disabled={adding} data-testid="monitor-add">
        {adding ? t("monAdding") : t("monAdd")}
      </button>
    </form>
    <p class="mon-limitline">
      <span class="mon-limits" data-testid="monitor-limits">{t("monLimits", { maxActive, addPerIp, ttlDays })}</span>
      <span class="mon-active" data-testid="monitor-active-count">{t("monActiveCount", { active: activeCount, maxActive })}</span>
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
  .mon-limitline { margin: 0; display: flex; flex-wrap: wrap; gap: 2px var(--s3); }
  .mon-limits,
  .mon-active {
    max-width: 74ch;
    font-size: var(--t-sm);
    line-height: 1.5;
    color: var(--ink-2);
    overflow-wrap: break-word;
  }
  .mon-active {
    margin-top: var(--s1);
    font-weight: 600;
    color: var(--head);
  }
  .mon-form {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--s2) var(--s3);
    margin-top: var(--s2);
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
  .mon-field label,
  .mon-field legend {
    font-size: var(--t-sm);
    font-weight: 600;
    color: var(--ink);
  }
  .mon-field input[type="text"],
  .mon-field select {
    min-height: 40px;
    min-width: 11rem;
    max-width: 100%;
    padding: 8px 10px;
    font: inherit;
    color: var(--ink);
    background: var(--surface, transparent);
    border: 1px solid var(--line);
    border-radius: 6px;
  }
  .mon-frequency {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s2);
  }
  .mon-frequency legend {
    width: 100%;
  }
  .mon-radio {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 500;
  }
  .mon-schedule {
    flex: 1 1 12rem;
    align-self: center;
    font-size: var(--t-sm);
    color: var(--ink-2);
  }
  .mon-submit {
    min-height: 40px;
  }
  .mon-error {
    margin-top: var(--s2);
    font-size: var(--t-sm);
    color: var(--danger, #a4262c);
    overflow-wrap: break-word;
  }
  .mon-ok {
    margin-top: var(--s2);
    font-size: var(--t-sm);
    font-weight: 600;
    color: var(--head);
    overflow-wrap: break-word;
  }
  @media (max-width: 640px) {
    .mon-field input[type="text"],
    .mon-field select {
      min-width: 0;
      width: 100%;
    }
    .mon-field {
      width: 100%;
    }
  }
</style>
