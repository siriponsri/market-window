<script lang="ts">
  import { onMount } from "svelte";
  import { buildAssistantContext, type AssistantDossier } from "../../lib/assistant/context.ts";
  import {
    ask,
    listModels,
    pickDefaultModel,
    PREFERRED_MODELS,
    type AssistantError,
    type ModelInfo,
  } from "../../lib/assistant/openrouter.ts";
  import { forgetKey, loadStoredKey, setKey } from "../../lib/assistant/keyStore.ts";
  import { t5 } from "../../lib/strings/live5.ts";
  import AssistantKeyForm from "./AssistantKeyForm.svelte";
  import AssistantAnswer from "./AssistantAnswer.svelte";
  import AssistantFacts from "./AssistantFacts.svelte";

  let { dossier }: { dossier: AssistantDossier } = $props();

  let keyValue = $state("");
  let remember = $state(false);
  let models = $state<ModelInfo[]>([]);
  let modelsLoading = $state(true);
  let modelsError = $state<AssistantError | null>(null);
  const FALLBACK_MODEL = PREFERRED_MODELS[0] ?? "anthropic/claude-haiku-5.5";
  let model = $state("");
  let question = $state("");
  let answer = $state<string | null>(null);
  let answerModel = $state("");
  let asking = $state(false);
  let error = $state<AssistantError | null>(null);
  let controller: AbortController | null = null;
  let askSeq = 0;

  const context = $derived(buildAssistantContext(dossier ?? { ingredient: "" }));
  const modelOptions = $derived(
    models.length > 0
      ? models
      : modelsError !== null
        ? [{ id: FALLBACK_MODEL, name: FALLBACK_MODEL, contextLength: null }]
        : [],
  );
  const canAsk = $derived(Boolean(keyValue.trim() && question.trim() && model && !asking));

  $effect(() => {
    if (modelOptions.length > 0 && !modelOptions.some((option) => option.id === model)) {
      model = modelOptions[0].id;
    }
  });

  onMount(() => {
    const stored = loadStoredKey();
    if (stored) {
      keyValue = stored;
      remember = true;
    }
    const modelsAbort = new AbortController();
    let disposed = false;
    void (async () => {
      const result = await listModels({ signal: modelsAbort.signal });
      if (disposed) return;
      modelsLoading = false;
      if (result.ok) {
        models = result.models;
        modelsError = null;
        model = pickDefaultModel(result.models) ?? "";
      } else {
        models = [];
        modelsError = result.error;
        model = FALLBACK_MODEL;
      }
    })();
    return () => {
      disposed = true;
      modelsAbort.abort();
      controller?.abort();
    };
  });

  function onKeyInput(value: string) {
    keyValue = value;
    setKey(value, remember);
    if (error && (error.kind === "missing-key" || error.kind === "bad-key")) error = null;
  }

  function onRememberChange(checked: boolean) {
    remember = checked;
    setKey(keyValue, checked);
  }

  function onForget() {
    askSeq += 1;
    controller?.abort();
    controller = null;
    asking = false;
    keyValue = "";
    remember = false;
    answer = null;
    answerModel = "";
    error = null;
    forgetKey();
  }

  function errorText(err: AssistantError): string {
    switch (err.kind) {
      case "bad-key":
        return t5("astErrBadKey");
      case "no-credit":
        return t5("astErrNoCredit");
      case "rate-limit":
        return err.retryAfterSeconds !== undefined
          ? t5("astErrRateLimit", { seconds: err.retryAfterSeconds })
          : t5("astErrRateLimitPlain");
      case "network":
        return t5("astErrNetwork");
      case "aborted":
        return t5("astErrAborted");
      case "missing-key":
        return t5("astErrMissingKey");
      case "missing-model":
        return t5("astErrMissingModel");
      case "missing-question":
        return t5("astErrMissingQuestion");
      case "bad-request":
        return t5("astErrBadRequest", { status: err.status ?? "" });
      case "server":
        return t5("astErrServer", { status: err.status ?? "" });
      case "bad-response":
        return t5("astErrBadResponse");
      case "models-unavailable":
        return t5("astErrModels");
      default:
        return t5("astErrBadResponse");
    }
  }

  function stop() {
    controller?.abort();
  }

  async function submit() {
    if (asking) return;
    const key = keyValue.trim();
    if (!key) {
      error = { kind: "missing-key" };
      return;
    }
    if (!model) {
      error = { kind: "missing-model" };
      return;
    }
    if (!question.trim()) {
      error = { kind: "missing-question" };
      return;
    }
    setKey(key, remember);
    const mine = ++askSeq;
    const requestController = new AbortController();
    controller = requestController;
    asking = true;
    error = null;
    answer = null;
    answerModel = "";
    const result = await ask({
      key,
      model,
      question: question.trim(),
      facts: context.facts,
      signal: requestController.signal,
    });
    if (mine !== askSeq) return;
    asking = false;
    controller = null;
    if (result.ok) {
      answer = result.answer;
      answerModel = result.model;
    } else {
      error = result.error;
    }
  }
</script>

<section class="panel live-panel ast-panel" data-testid="live-assistant" aria-labelledby="live-assistant-h">
  <div class="panel-head">
    <h2 id="live-assistant-h">{t5("astHeading")}</h2>
  </div>
  <div class="panel-body">
    <p class="ast-notice" data-testid="assistant-notice">{t5("astNotice")}</p>

    <form
      class="ast-form"
      onsubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <AssistantKeyForm
        keyValue={keyValue}
        {remember}
        onKeyInput={onKeyInput}
        onRememberChange={onRememberChange}
        onForget={onForget}
      />

      <div class="ast-field">
        <label for="ast-model-select">{t5("astModelLabel")}</label>
        {#if modelsLoading}
          <p class="ast-help" role="status">{t5("astModelLoading")}</p>
        {:else if modelOptions.length === 0}
          <p class="ast-help">{t5("astModelEmpty")}</p>
        {:else}
          <select
            id="ast-model-select"
            class="ast-select"
            bind:value={model}
            data-testid="assistant-model"
          >
            {#each modelOptions as option (option.id)}
              <option value={option.id}>{option.name === option.id ? option.id : `${option.name} (${option.id})`}</option>
            {/each}
          </select>
          {#if modelsError}
            <p class="ast-help ast-warn" role="status">{t5("astModelFallback", { model: FALLBACK_MODEL })}</p>
          {:else}
            <p class="ast-help">{t5("astModelNote")}</p>
          {/if}
        {/if}
      </div>

      <div class="ast-field">
        <label for="ast-question">{t5("astQuestionLabel")}</label>
        <textarea
          id="ast-question"
          class="ast-textarea"
          rows="3"
          maxlength="1000"
          placeholder={t5("astQuestionPlaceholder")}
          bind:value={question}
          data-testid="assistant-question"
        ></textarea>
      </div>

      <div class="ast-actions">
        <button type="submit" class="btn" disabled={!canAsk} data-testid="assistant-ask">
          {t5("astAsk")}
        </button>
        {#if asking}
          <button type="button" class="btn btn-2" onclick={stop} data-testid="assistant-stop">
            {t5("astStop")}
          </button>
        {/if}
      </div>
    </form>

    {#if error}
      <p class="ast-error" role="alert" data-testid="assistant-error">{errorText(error)}</p>
    {/if}

    {#if answer !== null}
      <AssistantAnswer {answer} facts={context.facts} model={answerModel || model} />
    {/if}

    <AssistantFacts
      facts={context.facts}
      truncated={context.truncated}
      maxChars={context.maxChars}
      droppedCount={context.droppedCount}
    />

    <p class="ast-disclaimer">{t5("astDisclaimer")}</p>
  </div>
</section>

<style>
  .ast-panel {
    min-width: 0;
  }
  .ast-panel .panel-body {
    min-width: 0;
  }
  .ast-notice {
    padding: var(--s3) var(--s4);
    margin-bottom: var(--s4);
    border: 1px solid var(--line);
    border-radius: var(--r-control);
    background: var(--surface-2);
    color: var(--ink-2);
    font-size: var(--t-sm);
    max-width: 72ch;
    overflow-wrap: anywhere;
  }
  .ast-form {
    display: grid;
    gap: var(--s4);
  }
  .ast-field {
    display: grid;
    gap: 4px;
    max-width: 44rem;
  }
  .ast-field label {
    font-size: var(--t-sm);
    font-weight: 700;
    color: var(--head);
  }
  .ast-select,
  .ast-textarea {
    width: 100%;
    min-height: 40px;
    padding: 8px 10px;
    border: 1.5px solid var(--ctl);
    border-radius: var(--r-control);
    background: var(--surface);
    color: var(--ink);
    font-size: var(--t-sm);
  }
  .ast-select {
    padding: 0 var(--s3);
    text-overflow: ellipsis;
  }
  .ast-textarea {
    resize: vertical;
    line-height: 1.5;
  }
  .ast-help {
    font-size: var(--t-sm);
    color: var(--muted);
    max-width: 72ch;
  }
  .ast-warn {
    color: var(--amber);
    font-weight: 600;
  }
  .ast-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s3);
  }
  .ast-error {
    margin-top: var(--s4);
    padding: var(--s3) var(--s4);
    border: 1px solid var(--red);
    border-radius: var(--r-control);
    background: var(--red-bg);
    color: var(--red);
    font-size: var(--t-sm);
    font-weight: 600;
    max-width: 72ch;
    overflow-wrap: anywhere;
  }
  .ast-disclaimer {
    margin-top: var(--s4);
    font-size: var(--t-sm);
    color: var(--muted);
    max-width: 72ch;
  }
</style>
