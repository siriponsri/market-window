# Provider smoke check

Run this CLI to check the provider connections configured in the Market Window project-root `.env`. It accepts process environment overrides. Use [the configuration template](../../.env.example) for variable names, the approved endpoints and spending rules. The service-account file belongs outside the repository. For a relative credential-file path, the base directory is the repository root.

Install the two pinned direct dependencies in an isolated Python 3.12 environment, then run from the repository root.

```powershell
py -3.12 -m venv ..\market-window-provider-venv
..\market-window-provider-venv\Scripts\python.exe -m pip install -r tools/providers/requirements.txt
..\market-window-provider-venv\Scripts\python.exe tools/providers/check.py
```

Read the four provider summary lines. The process returns 1 if any check fails and 0 if the checks pass or skip for missing configuration. An optional Typhoon completion can skip while the provider passes. The console shows fixed diagnostic codes and selected response metadata. It suppresses response bodies, exception text, credentials and credential paths.

| Provider | What the check verifies |
|---|---|
| OpenRouter | The current-key endpoint, when available, and one completion on the approved `deepseek/deepseek-v4.1-flash` model. The completion must return JSON with `ok` equal to `true`. Output is capped at 16 tokens. The console reports model, usage and cost basis. |
| Typhoon | The official free-tier model list and, if `TYPHOON_MODEL` is set to a listed ID, one completion with a fixed public prompt and a 16-token limit. |
| BigQuery | ADC or the configured credential file, a dry run against the public patents table, and a separate table-free `SELECT 1` with `BIGQUERY_MAX_BYTES_BILLED`. The dry-run estimate and the constant query's billed bytes describe different jobs. |
| Gemini | Pages of model metadata and IDs whose documented naming convention indicates TTS. This check uses only the list API. |

## OpenRouter spend

`spend-ledger.csv` accounts for this tool's OpenRouter requests. The effective cap is the smaller of `MW_LLM_BUDGET_USD` and the D50 USD 10 envelope. The request filters routes at USD 0.051 per million prompt tokens and USD 0.567 per million completion tokens, with a zero per-request charge. The preflight reserve uses the published model context as the input ceiling and 16 as the output ceiling. Check the key's account limit separately if other tools also use the envelope. [Model pricing and context](https://openrouter.ai/deepseek/deepseek-v4.1-flash) · [Routing price filters](https://openrouter.ai/docs/guides/routing/provider-selection#max-price).

The tool serializes ledger updates and writes a reserve before submitting the completion. The row settles to `reported` when the API supplies cost, or `estimate` when it supplies both token counts. If the cost remains unknown, the row stays `reserved` and blocks a later OpenRouter completion. Use OpenRouter's activity record to reconcile the row before a new run. If an interruption leaves `spend-ledger.lock`, remove that empty directory only after confirming the previous process has exited. Preserve the ledger across runs.

## Diagnose a failed check

- For HTTP 401 or 403, check the provider's key or ADC configuration and project permissions. For BigQuery, check the BigQuery API and the caller's `bigquery.jobs.create` permission in the configured project. Review dataset access and the US location if only the patents dry run fails. [BigQuery permissions](https://docs.cloud.google.com/bigquery/docs/running-queries#required_permissions).
- For `CREDENTIALS_FILE_UNAVAILABLE`, check that the private file exists and use forward slashes or a single-quoted path in `.env`. For absent credentials, provide the configured file or set up ADC. [ADC search order](https://docs.cloud.google.com/docs/authentication/application-default-credentials).
- For `MODEL_OUTSIDE_D50` or `BUDGET_PREFLIGHT`, check the approved model or inspect the ledger and the configured cap. For a completion HTTP 404 after a passing key check, check whether the model has an eligible schema-capable route at the approved prices. [Structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs).
- For `TYPHOON_MODEL_NOT_LISTED`, choose an available text model from the printed IDs. A missing `TYPHOON_MODEL` leaves the list check usable. [Typhoon API reference](https://docs.opentyphoon.ai/en/api-reference/) · [Typhoon free-tier FAQ](https://docs.opentyphoon.ai/en/faq/).

The tool uses Python's standard library for HTTP and uses the Google BigQuery SDK for Google authentication and queries. The direct dependencies and licence metadata are [python-dotenv, BSD-3-Clause](https://pypi.org/project/python-dotenv/1.2.4/) and [google-cloud-bigquery, Apache-2.0](https://pypi.org/project/google-cloud-bigquery/3.47.0/). [Gemini model-list API](https://ai.google.dev/api/models) · [Gemini TTS model documentation](https://ai.google.dev/gemini-api/docs/speech-generation).
