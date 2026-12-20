# Head-to-head declaration: general chatbots versus the official record (D122)

Frozen by the Main before any model call. Any change after the first model call is an amendment with a new timestamp and a reason.

## Question

How often do general chatbots, asked without tools, state correct, wrong, fabricated or missing facts about US generic entry for a drug, compared with the official records the live demo reads? The demo's answers come from those records by construction, so this study measures chatbot reliability and the value of traceable sourcing. It does not claim the demo reasons better than a chatbot.

## Drug selection (deterministic)

1. On the run date, query openFDA `/drug/orangebook.json` and Drugs@FDA.
2. Eligible ingredients: single-ingredient small-molecule NDA reference listed drugs with at least one Orange Book patent and at least one approved ANDA for the same ingredient in Drugs@FDA.
3. Normalise each ingredient name (lower case, trimmed), compute SHA-256 of the name, sort ascending by hash, take the first 20. Record the full eligible list and the 20 chosen with their hashes.

## Ground truth (fetched the same day, before scoring)

- ANDA holders: distinct sponsor names of approved ANDAs for the ingredient (Drugs@FDA), normalised (case, punctuation, legal suffixes such as Inc, LLC, Ltd, Pvt, Co removed).
- Orange Book patents: patent numbers and expiry dates listed for the ingredient's NDA products.
- Recruiting trials: ClinicalTrials.gov v2 studies with the ingredient as intervention and overall status RECRUITING.
All raw responses are saved with URL, time and SHA-256.

## Models and prompt

- Models through OpenRouter, no tools, no web search: `openai/gpt-6.3-astra` (ChatGPT-class) and `anthropic/claude-sonnet-5.5` (Claude-class), provider default reasoning, temperature default, one call per drug and model (40 calls).
- Identical prompt for both, asking for JSON with three lists: ANDA holders (US, FDA approved), Orange Book patents for the reference product with expiry dates (YYYY-MM-DD), and up to five currently recruiting trials with NCT numbers. The prompt allows "unknown" for any list.
- The prompt text is saved verbatim with the run; the model's knowledge cutoff is not disclosed to it.

## Scoring (script, no LLM judge)

- Patents: each stated number is correct (listed for the ingredient), wrong (listed in the Orange Book for a different ingredient) or fabricated (not in the Orange Book at all on the run date). Expiry date counts as correct only on exact match for a correct patent. Report precision, recall against the listed patents, fabricated rate and exact-expiry rate.
- ANDA holders: normalised name match; precision and recall against the ground-truth sponsors.
- Trials: an NCT number is correct if the study exists, is RECRUITING and lists the ingredient as an intervention; wrong if it exists but fails either condition; fabricated if it does not exist.
- "Unknown" or empty lists are counted as not answered, separately from errors.
- Results per model with counts and rates; no statistical test (20 drugs is descriptive).

## Spend and limits

At most USD 3, summed from the per-call cost OpenRouter returns; stop if the running total reaches USD 3. No retries beyond one on a transport error. Limitations to report: no tools (consumer chatbots may browse), one prompt wording, one run per model, US data only, knowledge cutoffs differ.
