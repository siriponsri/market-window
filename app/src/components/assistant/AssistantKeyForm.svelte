<script lang="ts">
  import { t5 } from "../../lib/strings/live5.ts";

  let {
    keyValue,
    onKeyInput,
    onForget,
  }: {
    keyValue: string;
    onKeyInput: (value: string) => void;
    onForget: () => void;
  } = $props();
</script>

<div class="ast-key">
  <div class="ast-field">
    <label for="ast-key-input">{t5("astKeyLabel")}</label>
    <input
      id="ast-key-input"
      class="ast-input"
      type="password"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      placeholder={t5("astKeyPlaceholder")}
      value={keyValue}
      oninput={(event) => onKeyInput(event.currentTarget.value)}
      data-testid="assistant-key"
    />
    <p class="ast-help">{t5("astKeyHelp")}</p>
  </div>

  <div class="ast-key-actions">
    <button type="button" class="btn btn-2" onclick={onForget} disabled={!keyValue} data-testid="assistant-forget">
      {t5("astForget")}
    </button>
    {#if keyValue.trim()}
      <span class="ast-key-status" role="status">{t5("astKeyHeld")}</span>
    {/if}
  </div>
</div>

<style>
  .ast-key {
    display: grid;
    gap: var(--s3);
    max-width: 44rem;
  }
  .ast-field {
    display: grid;
    gap: 4px;
  }
  .ast-field label {
    font-size: var(--t-sm);
    font-weight: 700;
    color: var(--head);
  }
  .ast-input {
    min-height: 40px;
    width: 100%;
    padding: 0 10px;
    border: 1.5px solid var(--ctl);
    border-radius: var(--r-control);
    background: var(--surface);
    color: var(--ink);
    font-size: var(--t-sm);
  }
  .ast-help {
    font-size: var(--t-sm);
    color: var(--muted);
    max-width: 72ch;
  }
  .ast-key-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s3);
  }
  .ast-key-status {
    font-size: var(--t-sm);
    color: var(--muted);
  }
</style>
