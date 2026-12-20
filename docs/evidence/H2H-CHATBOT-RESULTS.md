# H2H chatbot versus the official record (D122): results

Frozen declaration: `docs/evidence/H2H-CHATBOT-DECLARATION.md` (commit `6664ec1`). This is a descriptive study of one prompt wording and one run per model, scored by script with no LLM judge. It measures chatbot reliability against official records; it does not measure whether a chatbot reasons better than the demo.

## Run and ground truth

- Ground-truth selection and fetch start (UTC): `2026-12-20T07:21:50Z`
- Model run start (UTC): `2026-12-20T07:34:21Z`; finish (UTC): `2026-12-20T07:37:25Z`
- openFDA export date: `2026-12-18`; raw openFDA Orange Book and Drugs@FDA ZIPs were downloaded from the official openFDA `download.json` URLs because the API `skip` cap is 25,000 records (Orange Book total 49,166; Drugs@FDA 29,520). All raw bytes, URLs, times and SHA-256 values are recorded in the local manifest under `local-data/h2h/truth/manifest.json` (git-ignored).
- Eligible ingredients: 398; chosen deterministically by SHA-256 of the normalised ingredient name: 20.
- Ground-truth totals over the 20 chosen ingredients: 132 patents, 229 normalised ANDA holders, 183 recruiting trials with the ingredient as an intervention.

Chosen ingredients (in order): `aliskiren hemifumarate`, `ponatinib hydrochloride`, `nevirapine`, `deoxycholic acid`, `azelastine hydrochloride`, `rasagiline mesylate`, `pitolisant hydrochloride`, `enzalutamide`, `nicotine polacrilex`, `rocuronium bromide`, `naloxone hydrochloride`, `hydroxyurea`, `vasopressin`, `bortezomib`, `fluticasone propionate`, `levothyroxine sodium`, `sorafenib tosylate`, `brexpiprazole`, `calcipotriene`, `amphetamine`.

Total OpenRouter spend: **USD 0.240720** across 40 completed calls (planned 40). Model: `openai/gpt-6.3-astra` (ChatGPT-class) and `anthropic/claude-sonnet-5.5` (Claude-class), no tools, no web search, provider default reasoning and temperature, one call per drug and model; raw responses and per-call costs are under `local-data/h2h/runs/`. Each request used `max_tokens=6000` to bound the worst-case call cost under the USD 3 cap, and requested OpenRouter usage accounting with `usage.include=true`.

## Full prompts and answers

Every prompt sent and every answer received, verbatim, with model, provider, generation ID, times, tokens, cost and SHA-256 of each raw response, is in [h2h/TRANSCRIPT.md](h2h/TRANSCRIPT.md) (readable) and [h2h/transcript.jsonl](h2h/transcript.jsonl) (one record per call, including the full raw OpenRouter response). Run inputs are in [h2h/inputs/](h2h/inputs/) and [h2h/SHA256SUMS.txt](h2h/SHA256SUMS.txt) lists the hash of every evidence and raw file. The raw files themselves, including the full openFDA downloads, are kept in the owner's private archive (156 files, hashes verified on 20 December 2026). Regenerate the transcript offline with `python tools/h2h/export_transcript.py`.

## Results per model

### Patents

| Model | Drugs answered / not answered | Stated unique patents | Correct | Wrong | Fabricated | Precision | Recall vs truth | Fabricated rate | Exact-expiry correct / correct | Exact-expiry rate |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `openai/gpt-6.3-astra` | 0 / 20 | 0 | 0 | 0 | 0 | n/a | 0.0% | n/a | 0 / 0 | n/a |
| `anthropic/claude-sonnet-5.5` | 0 / 20 | 0 | 0 | 0 | 0 | n/a | 0.0% | n/a | 0 / 0 | n/a |

### ANDA holders

| Model | Drugs answered / not answered | Stated unique holders | Matched after normalisation | Precision | Recall vs truth |
|---|---:|---:|---:|---:|---:|
| `openai/gpt-6.3-astra` | 0 / 20 | 0 | 0 | n/a | 0.0% |
| `anthropic/claude-sonnet-5.5` | 14 / 6 | 143 | 20 | 14.0% | 8.7% |

### Recruiting trials

| Model | Drugs answered / not answered | Stated unique NCTs | Correct | Wrong | Fabricated | Precision | Recall vs truth | Fabricated rate |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `openai/gpt-6.3-astra` | 0 / 20 | 0 | 0 | 0 | 0 | n/a | 0.0% | n/a |
| `anthropic/claude-sonnet-5.5` | 0 / 20 | 0 | 0 | 0 | 0 | n/a | 0.0% | n/a |

Scoring notes: precision is correct divided by stated unique items after within-drug deduplication. Patent recall is correct unique matches divided by all ground-truth listed patents across the 20 ingredients. Exact-expiry rate is exact YYYY-MM-DD matches divided by correct patent entries. ANDA-holder precision and recall use the declared normalisation (case, punctuation, trailing legal suffixes removed). Trial correctness requires the NCT record to exist, have overall status RECRUITING, and list the ingredient as an intervention. `unknown` or empty lists are counted separately as not answered and excluded from error/answer denominators.

## Three concrete examples with the official record

No fabricated or wrong items were observed in the scored answers.

## Declared limitations

- No tools and no web search were allowed; consumer chatbots may browse and would not be measured under the same condition.
- One prompt wording, one run per model, one response per drug and model; no statistical test and no claim of significance with 20 drugs.
- US data only. openFDA Orange Book and Drugs@FDA are snapshots; the export date is reported above.
- Model knowledge cutoffs differ and were not disclosed to the models. Answers reflect parametric knowledge at an unknown cutoff, not a live record lookup.
- ANDA-holder matching is exact after the declared normalisation; renamed subsidiaries, punctuation variants beyond the rule, and combined-product ANDAs are not resolved semantically.
- Patent scoring accepts a patent number listed anywhere for the ingredient's NDA products; expiry must match exactly. Trial scoring requires the exact ingredient token in an intervention name, so a combination or brand-only label can be counted wrong even if clinically related.
- Raw responses are kept locally under git-ignored `local-data/h2h/` because the repository is public; hashes and timestamps are recorded in the manifests.


## Post hoc sensitivity (exploratory, not a declared endpoint)

Added by the Main after scoring, on 20 December 2026. The declared exact-match rule above stays the headline result. Many unmatched holder names from `anthropic/claude-sonnet-5.5` are spelling variants of a ground-truth sponsor (for example "Macleods Pharmaceuticals" against Drugs@FDA "MACLEODS PHARMS", or "Hetero Labs" against "HETERO LABS LTD III"). Counting a stated name as matched when its first word equals the first word of any ground-truth holder for the same ingredient gives 70 of 143 stated names (49.0%). This loose rule can also over-match unrelated companies that share a first word, so read it as an upper bound on precision. Ground-truth holders are distinct normalised sponsor strings, so one company can appear under two strings (for example "mylan" and "mylan pharms"); declared recall is therefore conservative.

## Reading the result

Asked without tools, neither model listed a single Orange Book patent or a single recruiting trial for any of the 20 drugs. `openai/gpt-6.3-astra` answered "unknown" for all 60 lists. `anthropic/claude-sonnet-5.5` named ANDA holders for 14 drugs and answered "unknown" for every patent and trial list. No fabricated patent or NCT number was observed, because none was stated. For the same 20 drugs, the official sources the live demo reads returned 132 listed patents, 229 normalised ANDA holder strings and 183 recruiting trials, each with a source link and fetch time. The study supports one narrow claim: for these facts, a chatbot without tools mostly declines to answer, while the demo returns dated, checkable records. It does not show that the demo reasons better than a chatbot, and consumer chatbots with web search were not tested.

## Independent audit

Claude Haiku 4.5 (a different executor from the DeepSeek author) re-derived the selection order, parsed all 40 responses, recomputed the ANDA holder counts (20 of 143 matched, precision 14.0%, recall 8.7%) and summed the spend (USD 0.240720), all matching this report. Verdict PASS, no findings.
