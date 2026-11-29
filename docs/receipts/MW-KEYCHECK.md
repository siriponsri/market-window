# MW-KEYCHECK provider smoke test

**Status: READY_FOR_REVIEW.** The single owner-configured run on 29 November 2026 exited 1. OpenRouter and Gemini passed. The Typhoon list parser was corrected and verified using the public list endpoint after the run. BigQuery did not reach Google because the configured credential file was absent.

| Provider | Owner-configured run | Evidence and follow-up |
|---|---|---|
| OpenRouter | PASS | Key endpoint and structured completion returned HTTP 200. Returned model `deepseek/deepseek-v4.1-flash`, 183 prompt tokens and 6 completion tokens. OpenRouter reported USD 0.0000104949. The ledger contains one reported row. |
| Typhoon | FAIL | The model-list request returned HTTP 200, and the original parser expected an object with a `data` array. The public endpoint returned a top-level array. The corrected parser passed a keyless public check and accepts both shapes. An owner-configured run of the corrected parser and any chat completion remain NOT_RUN. |
| BigQuery | FAIL | The configured credential file was unavailable. The patents dry run and constant query are both NOT_RUN, so estimated and billed bytes are unavailable. Verify the private file exists and that `GOOGLE_APPLICATION_CREDENTIALS` resolves to it. A single-quoted value or forward slashes avoid Windows backslash escapes. Once the file is available, check BigQuery API enablement and `bigquery.jobs.create` if Google rejects either query. |
| Gemini | PASS | Model metadata returned HTTP 200 with five TTS IDs, listed in the console transcript. The run made no generation or TTS request. |

## Owner-configured console

Ran `py -3.12 -B tools/providers/check.py` from the repository root using a project-local temporary dependency target. The transcript below contains only the CLI's redacted output.

```text
OpenRouter key PASS http=200 ms=454
OpenRouter chat PASS http=200 ms=1140 model=deepseek/deepseek-v4.1-flash prompt_tokens=183 completion_tokens=6 cost_usd=0.0000104949 cost_basis=reported
OpenRouter summary PASS http=- ms=1594
Typhoon summary FAIL http=- ms=203 reason=INVALID_MODEL_LIST
BigQuery credentials file: absent
BigQuery summary FAIL http=- ms=0 reason=CREDENTIALS_FILE_UNAVAILABLE
Gemini models PASS http=200 ms=235 tts=yes models=models/gemini-2.5-flash-preview-tts,models/gemini-2.5-pro-preview-tts,models/gemini-3.1-flash-tts-preview,models/gemini-3.8-flash-lite-tts,models/gemini-3.8-flash-tts
Gemini summary PASS http=- ms=235
```

The original Typhoon parser did not print its HTTP status. Its `INVALID_MODEL_LIST` branch was reachable only after HTTP 200. The follow-up below used a direct public GET with no authorization header to check the wire format and exercise the corrected parser. The model was deliberately unset in that follow-up.

```text
Typhoon models PASS http=200 ms=187 models=typhoon-asr-edge,typhoon-asr-realtime,typhoon-isan-asr-realtime,typhoon-ocr,typhoon-ocr-preview,typhoon-ocr-v1.5,typhoon-v2.5-30b-a3b-instruct
Typhoon chat SKIP http=- ms=- missing=TYPHOON_MODEL
```

## Local verification and dependencies

- Synthetic checks passed for missing configuration, provider independence, exception redaction, OpenRouter JSON request and ledger settlement, budget refusal, unresolved dispatch, Typhoon model lists in both response shapes, Gemini pagination and the two BigQuery job modes. The BigQuery synthetic check inspected the submitted SQL and flags. These fixtures used no owner credentials.
- Runtime was Python 3.12.10. The wheel hashes below are SHA-256 values from the install report. [python-dotenv release](https://pypi.org/project/python-dotenv/1.2.4/) [BigQuery SDK release](https://pypi.org/project/google-cloud-bigquery/3.47.0/) [google-auth release](https://pypi.org/project/google-auth/2.63.1/).

| Dependency | Version | Licence | Wheel SHA-256 |
|---|---|---|---|
| python-dotenv | 1.2.4 | BSD-3-Clause | `42269a8a5b3fd54ffa6f3d84b18abed50064717576b4ecf03dc4a55d8aa04fdc` |
| google-cloud-bigquery | 3.47.0 | Apache-2.0 | `4e42781c3aa7acfc1d3a91ac4052aafcbc05288a4cc1796550f4f94cb9ee3aba` |
| google-auth, SDK dependency | 2.63.1 | Apache-2.0 | `3c977ca57114a302c2589f3a24be7ca1b6862d30da7619f4230a78809f58a0e9` |

The executor did not open, read or print `.env`. The smoke-check process loaded it at runtime. The transcript and [spend ledger](../../tools/providers/spend-ledger.csv) contain no keys, tokens, authorization headers, credential file contents or credential paths. The ledger's token columns contain numeric usage counts.

The planner owns integration. [Run instructions and diagnostics](../../tools/providers/README.md).
