# Monitor model comparison, 22 December 2026

## Protocol (written before any model call)

Purpose: choose low-cost models for the scheduled Monitor report. The owner allowed free use of Typhoon and a USD 5 cap on OpenRouter. This comparison stops at USD 1.50 of recorded OpenRouter spend. It is a small engineering check for this one task. It is not a benchmark and does not rank the models in general.

**Input.** Three ingredients: metformin, sitagliptin and apixaban. Official snapshots come from the Worker's own `fetchSnapshot`, taken once and reused for every model. The prompts, parser and validator are the Worker's own modules at commit `3a9a1ef`.

**Stage 1, researcher.** Each candidate gets the Worker's research query and one Exa search with at most six results, as the Worker does. Candidates: `openai/gpt-6-luna`, `anthropic/claude-haiku-5.5`, `tencent/hy4-flash`, `deepseek/deepseek-v4.1-flash-1214`. One run per ingredient, 12 calls in all.

**Stage 2, writer.** Every candidate gets the same research text and sources for an ingredient, taken from the researcher selected in stage 1. Candidates: `typhoon-v2.5-30b-a3b-instruct` (Typhoon API), `openai/gpt-6-luna`, `anthropic/claude-haiku-5.5`, `tencent/hy4-flash`, `qwen/qwen4-35b-a3b`, `deepseek/deepseek-v4.1-flash-1214`, `mistralai/mistral-5-flash`. Two runs per ingredient, 42 calls in all.

**Settings.** The Worker's token limits (2,048 for research, 2,400 for writing), provider default temperature, reasoning switched off where the model accepts it. No retry of an unsuitable answer. One retry for HTTP 429 or a connection failure, recorded as a retry. The client waits up to 90 seconds so slow models can be measured, but any answer over 30 seconds counts as a failure because the Worker stops there.

**Automatic measures.** Success within 30 seconds, valid JSON, report items kept and dropped by the validator, filled sections out of four, cited sources, median and maximum latency, and `usage.cost` as reported by OpenRouter.

**Selection rule.**

1. A researcher must answer all three ingredients in time and return at least two source links each time. Among those, the lowest cost wins unless a manual reading of the source list finds that most sources are off topic.
2. A writer must succeed in at least five of six runs, with all four sections filled in at least five of six. Rank the qualifying writers by the share of items kept, then by cost.
3. The Main then reads the Thai of the top candidates for errors in meaning and unnatural wording. This is one reader's judgement and is reported as such. No model grades another model.
4. The proposal names a main model and a fallback for each role. The owner decides.

## Amendment (after stage 1, before any writer call)

Stage 1 selected `deepseek/deepseek-v4.1-flash-1214` as researcher. While preparing stage 2 the Main found that the Worker cut the snapshot JSON at 18,000 characters. The three snapshots are 64,692, 34,724 and 29,837 bytes, so the writer never saw the NHS volumes or the Thai median prices. Stage 2 therefore uses a corrected writer prompt: a compact view of the snapshot (`worker/src/monitor/writer-view.ts`), an instruction to copy numbers exactly, and a validator that accepts only numbers from that view, the diff and the research text. The candidates, runs, limits and selection rule are unchanged. The research query now also states the date; stage 1 ran without it and was not repeated.

## Second amendment (after the first writer round)

The first writer round is kept as round A and is not used to rank models. At the Worker's limit of 2,400 output tokens, 27 of 30 answers from the five models that replied were cut off before the JSON closed; only three GPT-6 Luna answers were complete. This is a Worker fault: with these settings most Monitor runs would have failed. Mistral 5 Flash rejected all six calls because its reasoning cannot be switched off. Typhoon did not answer within 90 seconds in six runs; separate probes took 36 seconds for 8 output tokens and 68 seconds for 600.

Round B repeats all 42 calls. The writer prompt now asks for two or three items per section, with at most two short sentences per item and language, and the output limit is 4,000 tokens. Mistral runs with low reasoning effort. Typhoon may take up to 300 seconds so that its Thai can be read, but the 30 second rule still decides whether it qualifies. The selection rule is unchanged.

## Results

### Stage 1, researcher

All 12 calls succeeded. The provider's search fee makes up most of the cost, so the models are close.

| Model | Cost per run (USD) |
|---|---|
| DeepSeek V4.1 Flash 1214 | 0.0074 |
| Hy4 Flash | 0.0075 |
| GPT-6 Luna | 0.0079 |
| Claude Haiku 5.5 | 0.0083 |

DeepSeek wins under rule 1. Hy4 Flash is the fallback.

### Stage 2, writer (round B, six runs per model)

| Model | Successful runs | Items kept | Items with a Chinese or Russian word | Cost per run (USD) | Time, median and longest |
|---|---|---|---|---|---|
| GPT-6 Luna | 6 | 62 of 64 (97%) | 0 | 0.00147 | 13.3 s, 15.2 s |
| Hy4 Flash | 5 | 57 of 59 (97%) | 9 | 0.00059 | 17.4 s, 22.8 s |
| Qwen4 35B | 5 | 66 of 70 (94%) | 24 | 0.00132 | 10.9 s, 74.6 s |
| DeepSeek V4.1 Flash 1214 | 5 | 65 of 69 (94%) | 2 | 0.00095 | 14.3 s, 38.7 s |
| Claude Haiku 5.5 | 3 (three cut off) | not ranked | 0 | 0.00259 | not ranked |
| Mistral 5 Flash | 0 (all cut off) | not ranked | not ranked | 0.00148 | not ranked |
| Typhoon v2.5 30B | 0 (over 30 seconds) | not ranked | 0 | free | 104 to 163 s in the first four runs |

The foreign-word column was added after round B, when the Main noticed the problem while reading. It was not in the protocol.

**Typhoon.** The four answers read before this section was written were valid and complete JSON, but each took between 104 and 163 seconds. The Worker stops at 30 seconds, so Typhoon does not qualify. Its Thai flows well, but it renders "generic drug" as "ยาจำลอง" and leaves fragments such as "ยา_generic". Its two remaining runs had not finished and cannot change the outcome.

**Reading of the Thai (one reader, the Main).** GPT-6 Luna is careful and accurate. Hy4 Flash mixes English field names into sentences. DeepSeek gives good figures, but once attributed the Thai essential medicines list to the United States. Qwen has unnatural wording.

### Final check of the whole Worker

`runMonitorItem` was run with the real adapters, price limits and spending ledger, using DeepSeek for research and GPT-6 Luna for writing. Reading the first two rounds of reports led to three more fixes:

1. NHS totals reached the writer unrounded (`2,394,274.3200000003`). The diff now holds whole numbers.
2. One GPT-6 Luna item contained a Chinese word. The validator now drops any item with Chinese, Japanese, Korean or Cyrillic letters.
3. The text did not say that the NHS England figures cover hospitals only. The prompt now requires it.

After these fixes, metformin, sitagliptin and apixaban each produced a complete report in 24 to 30 seconds with no item dropped. The average cost was USD 0.0092 per report. Thai government purchase data was missing because e-GP was not configured in this test.

### Proposal

| Role | Main model | Fallback |
|---|---|---|
| Research | DeepSeek V4.1 Flash 1214 | Hy4 Flash |
| Writing | GPT-6 Luna | DeepSeek V4.1 Flash 1214 |

Ten drugs with daily reports would cost about USD 0.09 a day, or about USD 2.8 a month. The Worker does not switch models by itself; a fallback is a configuration change. The owner decides.

Recorded OpenRouter spend, including the final check: USD 0.25 of the USD 5 cap.

### Limits

- Three ingredients and six runs per model are too few for a general ranking.
- The validator checks that a number exists in the evidence, not that the sentence uses it with the right meaning.
- The adapter uses OpenRouter's web plugin, which its documentation marks as deprecated in favour of the `openrouter:web_search` tool.
