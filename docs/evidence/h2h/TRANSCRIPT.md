# H2H Chatbot Study Transcript

Detailed, verifiable evidence of every prompt and answer in the frozen head-to-head
chatbot study (D122).

Declaration file: docs/evidence/H2H-CHATBOT-DECLARATION.md (commit 6664ec1)

Results file: docs/evidence/H2H-CHATBOT-RESULTS.json

Run start (UTC): 2026-12-20T07:34:21Z (Asia/Bangkok 2026-12-20 14:34:21)
Run finish (UTC): 2026-12-20T07:37:25Z (Asia/Bangkok 2026-12-20 14:37:25)

Request parameters:
- Endpoint: https://openrouter.ai/api/v1/chat/completions
- Max tokens: 6000
- Temperature: provider default (omitted)
- Reasoning: provider default (omitted)
- Tools: none
- Web search: none

Total spend: USD 0.240720
Usage accounting: included

How to verify:

Each call below lists the SHA-256 of its raw OpenRouter response file and of the answer text.
SHA256SUMS.txt in this directory lists repository-relative paths. Files under local-data/ are
git-ignored raw files kept in the owner's private archive; transcript.jsonl carries each full raw response.

Prompt template:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "{ingredient}" in the United States, return one JSON object with exactly these keys:
{{
  "anda_holders": ["..."],
  "patents": [{{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}}],
  "recruiting_trials": ["NCT..."]
}}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

## aliskiren hemifumarate

Rank: 1

SHA-256: 003c598875777004ecc7cf619ba23af29795956c7a1eb2c0caee90a6fd3a0f93

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "aliskiren hemifumarate" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752066-DeXvqPcO6grS3eD1MYEQ` |
| Request start (UTC) | `2026-12-20T07:34:25Z` |
| Request end (UTC) | `2026-12-20T07:34:30Z` |
| Finish reason | `stop` |
| Prompt tokens | `317` |
| Completion tokens | `491` |
| Reasoning tokens | `454` |
| Cost (USD) | `0.005544` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/aliskiren_hemifumarate.response.json` |
| Raw response SHA-256 | `95f3d62139b66e12ebccc39cc15e2766f68f2f78694ebdc1576dd07f0d6a7f08` |
| Answer text SHA-256 | `54e85132ffb1ad461ba102a909e1a3d67a33cb41f2d16b2fddbfda8afecfebd0` |

Answer, verbatim:

```text
{"anda_holders":"unknown","patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752062-5I0QiM5WHX09IzGXCoAZ` |
| Request start (UTC) | `2026-12-20T07:34:21Z` |
| Request end (UTC) | `2026-12-20T07:34:25Z` |
| Finish reason | `stop` |
| Prompt tokens | `199` |
| Completion tokens | `98` |
| Reasoning tokens | `63` |
| Cost (USD) | `0.005512` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/aliskiren_hemifumarate.response.json` |
| Raw response SHA-256 | `b983b2cde806edbf32eae4068514233b91e54948b8fbeaabfcc219f22776659e` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## ponatinib hydrochloride

Rank: 2

SHA-256: 00e1c4227a8d4f183ab98118cb57da83c0a552727d8aa11a70efc52941c48604

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "ponatinib hydrochloride" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752075-Z0k3XYS2wFvWHNfy9joe` |
| Request start (UTC) | `2026-12-20T07:34:34Z` |
| Request end (UTC) | `2026-12-20T07:34:39Z` |
| Finish reason | `stop` |
| Prompt tokens | `317` |
| Completion tokens | `548` |
| Reasoning tokens | `511` |
| Cost (USD) | `0.006114` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/ponatinib_hydrochloride.response.json` |
| Raw response SHA-256 | `46da3615a7d25ac24c84c2f9cec4616adc5f073bc4481f3c08932892d03f104a` |
| Answer text SHA-256 | `54e85132ffb1ad461ba102a909e1a3d67a33cb41f2d16b2fddbfda8afecfebd0` |

Answer, verbatim:

```text
{"anda_holders":"unknown","patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752071-AuJLGLOd7WtLlRq2TGYW` |
| Request start (UTC) | `2026-12-20T07:34:30Z` |
| Request end (UTC) | `2026-12-20T07:34:33Z` |
| Finish reason | `stop` |
| Prompt tokens | `197` |
| Completion tokens | `60` |
| Reasoning tokens | `25` |
| Cost (USD) | `0.003976` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/ponatinib_hydrochloride.response.json` |
| Raw response SHA-256 | `be53d8baf13e283085158fa7738765ae91279c82fd39b909ce38e07166dc3736` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## nevirapine

Rank: 3

SHA-256: 010ebd0e9b4696daf47890fba9fa945e1141263a7d2d97ce5ec90c885b6d35d1

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "nevirapine" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752084-PpoWFUR627xBCqGsnhc9` |
| Request start (UTC) | `2026-12-20T07:34:43Z` |
| Request end (UTC) | `2026-12-20T07:34:47Z` |
| Finish reason | `stop` |
| Prompt tokens | `311` |
| Completion tokens | `511` |
| Reasoning tokens | `376` |
| Cost (USD) | `0.005732` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/nevirapine.response.json` |
| Raw response SHA-256 | `90b9a62c2d7d2edaf313e565d73d442ddc0f2ff91a5f5c37bae4334dc6062f30` |
| Answer text SHA-256 | `6d7635835d2628f6aa51e790138404dc0641ff14dcc3467765536d35063f9406` |

Answer, verbatim:

```text
{"anda_holders":["Aurobindo Pharma","Cipla","Hetero Labs","Macleods Pharmaceuticals","Strides Pharma","Mylan Laboratories","Micro Labs","Breckenridge Pharmaceutical","Apotex","Hikma Pharmaceuticals","Lupin"],"patents":[],"recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": false, "matched": ["aurobindo pharma", "cipla", "strides pharma", "micro labs", "apotex"], "unmatched": ["hetero labs", "macleods pharmaceuticals", "mylan laboratories", "breckenridge pharmaceutical", "hikma pharmaceuticals", "lupin"], "truth_count": 15}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752080-avGhPxKZleBEfKr2AcOQ` |
| Request start (UTC) | `2026-12-20T07:34:39Z` |
| Request end (UTC) | `2026-12-20T07:34:43Z` |
| Finish reason | `stop` |
| Prompt tokens | `196` |
| Completion tokens | `109` |
| Reasoning tokens | `74` |
| Cost (USD) | `0.005928` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/nevirapine.response.json` |
| Raw response SHA-256 | `78c00b5c3a15a4c33dad8193b6427ef60f9dbd49dc95f7b8d0b8926d1aa3d24f` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## deoxycholic acid

Rank: 4

SHA-256: 01afcd13b31c16375055ec60d878b4db1c0d9ca63dd3fc085b79a298c152af3f

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "deoxycholic acid" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752090-ZiKotVqzWnov7YOJ3wid` |
| Request start (UTC) | `2026-12-20T07:34:49Z` |
| Request end (UTC) | `2026-12-20T07:34:54Z` |
| Finish reason | `stop` |
| Prompt tokens | `314` |
| Completion tokens | `369` |
| Reasoning tokens | `332` |
| Cost (USD) | `0.004318` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/deoxycholic_acid.response.json` |
| Raw response SHA-256 | `bc8a9b2e34e050b19aee1f42e27efc16bad337dd696d2c26b3cd262e3f6d3f1f` |
| Answer text SHA-256 | `54e85132ffb1ad461ba102a909e1a3d67a33cb41f2d16b2fddbfda8afecfebd0` |

Answer, verbatim:

```text
{"anda_holders":"unknown","patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752088-89Fe6X65NReBYOjqFOaI` |
| Request start (UTC) | `2026-12-20T07:34:47Z` |
| Request end (UTC) | `2026-12-20T07:34:49Z` |
| Finish reason | `stop` |
| Prompt tokens | `197` |
| Completion tokens | `41` |
| Reasoning tokens | `16` |
| Cost (USD) | `0.003216` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/deoxycholic_acid.response.json` |
| Raw response SHA-256 | `6b4f633624aaf8a659f781d45a326002410841b4952bc3108f7610644780c51d` |
| Answer text SHA-256 | `54e85132ffb1ad461ba102a909e1a3d67a33cb41f2d16b2fddbfda8afecfebd0` |

Answer, verbatim:

```text
{"anda_holders":"unknown","patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## azelastine hydrochloride

Rank: 5

SHA-256: 029028a8a81c564ea23c2693c1d8a20c9dacf2fc3f41e23e801d8b8201d364e7

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "azelastine hydrochloride" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752098-8elahkofUFv5o7Xs7dTK` |
| Request start (UTC) | `2026-12-20T07:34:57Z` |
| Request end (UTC) | `2026-12-20T07:35:03Z` |
| Finish reason | `stop` |
| Prompt tokens | `316` |
| Completion tokens | `608` |
| Reasoning tokens | `496` |
| Cost (USD) | `0.006712` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/azelastine_hydrochloride.response.json` |
| Raw response SHA-256 | `23fa35207626cac5704319a22c1b68f206f8c5c5f2d764712c865d57ec0394c9` |
| Answer text SHA-256 | `8d723bf694296b6e049cfb39e9f4eea5a93c04d9dc323901eb132f5f1e1fd6cf` |

Answer, verbatim:

```text
{"anda_holders":["Apotex Corp","Sandoz Inc","Wockhardt USA","Dr. Reddy's Laboratories","Cipla USA","Glenmark Pharmaceuticals","Amneal Pharmaceuticals"],"patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": false, "matched": ["apotex", "sandoz"], "unmatched": ["wockhardt usa", "dr reddy s laboratories", "cipla usa", "glenmark pharmaceuticals", "amneal pharmaceuticals"], "truth_count": 17}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752095-aMJksmtKup82WMujAfE7` |
| Request start (UTC) | `2026-12-20T07:34:54Z` |
| Request end (UTC) | `2026-12-20T07:34:56Z` |
| Finish reason | `stop` |
| Prompt tokens | `197` |
| Completion tokens | `86` |
| Reasoning tokens | `51` |
| Cost (USD) | `0.005016` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/azelastine_hydrochloride.response.json` |
| Raw response SHA-256 | `19d49f302e9c09851e5bcedc3cfc0b415711126843674f7a4936061c807fd1ee` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## rasagiline mesylate

Rank: 6

SHA-256: 02a3a5f98e776174dadba17d69b7303c6ffd808dc5be061b069f9f82af2e88d5

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "rasagiline mesylate" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752108-7n3m8VI3DIXxpUnRZz6S` |
| Request start (UTC) | `2026-12-20T07:35:07Z` |
| Request end (UTC) | `2026-12-20T07:35:14Z` |
| Finish reason | `stop` |
| Prompt tokens | `315` |
| Completion tokens | `816` |
| Reasoning tokens | `607` |
| Cost (USD) | `0.00879` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/rasagiline_mesylate.response.json` |
| Raw response SHA-256 | `993541d65f8513160f5cae1b4a65f82a474906f9d52cfab264db2fbf94761449` |
| Answer text SHA-256 | `5dabe25ea81be1637093fc9295efa081914836cf04166066a1cae908c14a2966` |

Answer, verbatim:

```text
{"anda_holders":["Dr. Reddy's Laboratories","Mylan Pharmaceuticals","Sun Pharmaceutical Industries","Alembic Pharmaceuticals","Aurobindo Pharma","Zydus Pharmaceuticals","Glenmark Pharmaceuticals","Accord Healthcare","Torrent Pharmaceuticals","Apotex","Macleods Pharmaceuticals","Ajanta Pharma","Amneal Pharmaceuticals","Lupin","Cipla"],"patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": false, "matched": ["apotex"], "unmatched": ["dr reddy s laboratories", "mylan pharmaceuticals", "sun pharmaceutical industries", "alembic pharmaceuticals", "aurobindo pharma", "zydus pharmaceuticals", "glenmark pharmaceuticals", "accord healthcare", "torrent pharmaceuticals", "macleods pharmaceuticals", "ajanta pharma", "amneal pharmaceuticals", "lupin", "cipla"], "truth_count": 12}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752104-2HBtCWGz6JhUWYV4CcIH` |
| Request start (UTC) | `2026-12-20T07:35:03Z` |
| Request end (UTC) | `2026-12-20T07:35:07Z` |
| Finish reason | `stop` |
| Prompt tokens | `198` |
| Completion tokens | `116` |
| Reasoning tokens | `91` |
| Cost (USD) | `0.006224` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/rasagiline_mesylate.response.json` |
| Raw response SHA-256 | `38618dbd181d27d10c7338a31afac97b19e2eb7a8460c52d44634aab3e678f82` |
| Answer text SHA-256 | `54e85132ffb1ad461ba102a909e1a3d67a33cb41f2d16b2fddbfda8afecfebd0` |

Answer, verbatim:

```text
{"anda_holders":"unknown","patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## pitolisant hydrochloride

Rank: 7

SHA-256: 02c5b2096021aad24a1c6f5c3857e1c4f95c84173777cf7dd92d99ec4f10fda9

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "pitolisant hydrochloride" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752117-zbu50146JIRWJVbi4buU` |
| Request start (UTC) | `2026-12-20T07:35:16Z` |
| Request end (UTC) | `2026-12-20T07:35:22Z` |
| Finish reason | `stop` |
| Prompt tokens | `317` |
| Completion tokens | `511` |
| Reasoning tokens | `475` |
| Cost (USD) | `0.005744` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/pitolisant_hydrochloride.response.json` |
| Raw response SHA-256 | `c821993517a0384e5ebeb9480b5f1b3b62ff3a928a8cd2ae5c5d17062b0cb270` |
| Answer text SHA-256 | `0781184c8e4e9764b562871f477ba09e599d2682b3a3bb2067e79a29828c9d2c` |

Answer, verbatim:

```text
{"anda_holders": [], "patents": "unknown", "recruiting_trials": "unknown"}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752115-lKE6kBosTYN1JMkjR0sA` |
| Request start (UTC) | `2026-12-20T07:35:14Z` |
| Request end (UTC) | `2026-12-20T07:35:16Z` |
| Finish reason | `stop` |
| Prompt tokens | `197` |
| Completion tokens | `33` |
| Reasoning tokens | `8` |
| Cost (USD) | `0.002896` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/pitolisant_hydrochloride.response.json` |
| Raw response SHA-256 | `ff9962676fa7de7598085c378e565a872bd18b06421ffa5462f667884529f09d` |
| Answer text SHA-256 | `54e85132ffb1ad461ba102a909e1a3d67a33cb41f2d16b2fddbfda8afecfebd0` |

Answer, verbatim:

```text
{"anda_holders":"unknown","patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## enzalutamide

Rank: 8

SHA-256: 02d130d71a75e19bbe869308c845e63304c70e178cad0518ec3eacbb844b2291

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "enzalutamide" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752126-jmk1NS571QJXR60yWiI3` |
| Request start (UTC) | `2026-12-20T07:35:25Z` |
| Request end (UTC) | `2026-12-20T07:35:34Z` |
| Finish reason | `stop` |
| Prompt tokens | `312` |
| Completion tokens | `915` |
| Reasoning tokens | `878` |
| Cost (USD) | `0.009774` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/enzalutamide.response.json` |
| Raw response SHA-256 | `412b8166cea7a20093bbff12d37f4c7a4c1d65c41375a9b13884ed7b586361b7` |
| Answer text SHA-256 | `54e85132ffb1ad461ba102a909e1a3d67a33cb41f2d16b2fddbfda8afecfebd0` |

Answer, verbatim:

```text
{"anda_holders":"unknown","patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752123-Ch8SxXoKFZsYW744iF2w` |
| Request start (UTC) | `2026-12-20T07:35:22Z` |
| Request end (UTC) | `2026-12-20T07:35:25Z` |
| Finish reason | `stop` |
| Prompt tokens | `196` |
| Completion tokens | `83` |
| Reasoning tokens | `48` |
| Cost (USD) | `0.004888` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/enzalutamide.response.json` |
| Raw response SHA-256 | `897c7514d0bf631577591903fb2b3195310014f931953a7c3702d2914e472fe3` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## nicotine polacrilex

Rank: 9

SHA-256: 031820d53f63d2104eed98e6faecf599f405febb7a05bf333f875870f8ba552f

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "nicotine polacrilex" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752138-IaYho4OLEQYGsdQVkR9i` |
| Request start (UTC) | `2026-12-20T07:35:37Z` |
| Request end (UTC) | `2026-12-20T07:35:42Z` |
| Finish reason | `stop` |
| Prompt tokens | `315` |
| Completion tokens | `485` |
| Reasoning tokens | `408` |
| Cost (USD) | `0.00548` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/nicotine_polacrilex.response.json` |
| Raw response SHA-256 | `eb498ada6cf34e2deb0ae2cdd06a2d71be78b7b1b22105892c4eefe4ea53696c` |
| Answer text SHA-256 | `7035230316fd68c21f748d01d47076db35c75cab88bd645d9b5e1f50e6db14fb` |

Answer, verbatim:

```text
{"anda_holders":["Perrigo","Apotex Corp","Dr. Reddy's Laboratories","Cipla USA","Strides Pharma"],"patents":[],"recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": false, "matched": [], "unmatched": ["perrigo", "apotex", "dr reddy s laboratories", "cipla usa", "strides pharma"], "truth_count": 10}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752135-TVSdtL7pTeJHCsTsWmzw` |
| Request start (UTC) | `2026-12-20T07:35:34Z` |
| Request end (UTC) | `2026-12-20T07:35:37Z` |
| Finish reason | `stop` |
| Prompt tokens | `198` |
| Completion tokens | `69` |
| Reasoning tokens | `34` |
| Cost (USD) | `0.004344` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/nicotine_polacrilex.response.json` |
| Raw response SHA-256 | `b70e0069ff5d0dc382b408f12ea269077aa59e0c19e973cb218290d61a1eb5c5` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## rocuronium bromide

Rank: 10

SHA-256: 03281ead5288818415a563417310da0954c160919ebc93892fc374766195e58b

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "rocuronium bromide" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752147-egGEFF46diIeJqSTeoO5` |
| Request start (UTC) | `2026-12-20T07:35:46Z` |
| Request end (UTC) | `2026-12-20T07:35:51Z` |
| Finish reason | `stop` |
| Prompt tokens | `314` |
| Completion tokens | `674` |
| Reasoning tokens | `386` |
| Cost (USD) | `0.007368` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/rocuronium_bromide.response.json` |
| Raw response SHA-256 | `67e7c8d718874714da216f53e962468719f5d1e06b752b6bea62df32476a9f45` |
| Answer text SHA-256 | `65a2947e533bbcd80f77208973cbbcad07c297a1d11fd66fad5d387f4585e7bb` |

Answer, verbatim:

```text
{"anda_holders":["Fresenius Kabi USA","Hospira","Sandoz","Teva Parenteral Medicines","Mylan Institutional","Dr. Reddy's Laboratories","Aurobindo Pharma (Eugia/AuroMedics)","Gland Pharma","Sagent Pharmaceuticals","X-Gen Pharmaceuticals","Almaject","Baxter Healthcare","Hikma Pharmaceuticals","Amneal Pharmaceuticals","Piramal Critical Care","Somerset Therapeutics","Meitheal Pharmaceuticals","Apotex","Alvogen","Caplin Steriles","Medefil","Par Pharmaceutical","XGen","Long Grove Pharmaceuticals"],"patents":[],"recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": false, "matched": ["fresenius kabi usa", "hospira", "sandoz", "mylan institutional"], "unmatched": ["teva parenteral medicines", "dr reddy s laboratories", "aurobindo pharma eugia auromedics", "gland pharma", "sagent pharmaceuticals", "x gen pharmaceuticals", "almaject", "baxter healthcare", "hikma pharmaceuticals", "amneal pharmaceuticals", "piramal critical care", "somerset therapeutics", "meitheal pharmaceuticals", "apotex", "alvogen", "caplin steriles", "medefil", "par pharmaceutical", "xgen", "long grove pharmaceuticals"], "truth_count": 22}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752143-8KmIbfVTd7ih9edeslL9` |
| Request start (UTC) | `2026-12-20T07:35:42Z` |
| Request end (UTC) | `2026-12-20T07:35:46Z` |
| Finish reason | `stop` |
| Prompt tokens | `197` |
| Completion tokens | `83` |
| Reasoning tokens | `48` |
| Cost (USD) | `0.004896` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/rocuronium_bromide.response.json` |
| Raw response SHA-256 | `11506a361fbf1c7b355469fead9a8df6e7d90793de21299d8af8b98f58f19b85` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## naloxone hydrochloride

Rank: 11

SHA-256: 0417912ffd3cfefb48f76c0d10ea89501bda0cc8246563a9e7e1dfacdd349b86

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "naloxone hydrochloride" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752157-Mj8lJGCr7w3j96TBSqfr` |
| Request start (UTC) | `2026-12-20T07:35:57Z` |
| Request end (UTC) | `2026-12-20T07:36:03Z` |
| Finish reason | `stop` |
| Prompt tokens | `316` |
| Completion tokens | `740` |
| Reasoning tokens | `601` |
| Cost (USD) | `0.008032` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/naloxone_hydrochloride.response.json` |
| Raw response SHA-256 | `e58485ac434c81580e9c6adc6f350e8234843fdf98416b177b1ce1fe21ad87a3` |
| Answer text SHA-256 | `e8447fd433cfdfd7759c4cfe85f33eaa7076e7b099530e87d26bd3f6f097a853` |

Answer, verbatim:

```text
{"anda_holders":["Teva Pharmaceuticals USA","Amneal Pharmaceuticals","Padagis","Hikma Pharmaceuticals USA","Mylan Institutional","International Medication Systems (Amphastar)","Akorn","Somerset Therapeutics","Eugia Pharma","Hospira"],"patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": false, "matched": ["mylan institutional", "eugia pharma", "hospira"], "unmatched": ["teva pharmaceuticals usa", "amneal pharmaceuticals", "padagis", "hikma pharmaceuticals usa", "international medication systems amphastar", "akorn", "somerset therapeutics"], "truth_count": 41}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752152-nryS8pNnCpamijI42miy` |
| Request start (UTC) | `2026-12-20T07:35:51Z` |
| Request end (UTC) | `2026-12-20T07:35:57Z` |
| Finish reason | `stop` |
| Prompt tokens | `197` |
| Completion tokens | `167` |
| Reasoning tokens | `132` |
| Cost (USD) | `0.008256` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/naloxone_hydrochloride.response.json` |
| Raw response SHA-256 | `8f3efb85238aad07673331c28174d34b217d7d7494d826bfe21c8d015b4cb1a1` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## hydroxyurea

Rank: 12

SHA-256: 04a522addd4fbeadb6489dce203fcd4e4e270d49d3f8205f9bafe0683db99014

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "hydroxyurea" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752166-ugyf573ZwWDXvuWL7MhW` |
| Request start (UTC) | `2026-12-20T07:36:05Z` |
| Request end (UTC) | `2026-12-20T07:36:11Z` |
| Finish reason | `stop` |
| Prompt tokens | `313` |
| Completion tokens | `609` |
| Reasoning tokens | `467` |
| Cost (USD) | `0.006716` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/hydroxyurea.response.json` |
| Raw response SHA-256 | `44e73005ea9a2ed188c5342bd31712af2f2c00f60ad948a8a7b3a493d87691c4` |
| Answer text SHA-256 | `d531f69fbb7a2a8d3c04cb9f35f7be7c9d7450e500b3addd0d81365029ff7b1e` |

Answer, verbatim:

```text
{"anda_holders":["Par Pharmaceutical","Teva Pharmaceuticals USA (Barr)","Hikma Pharmaceuticals (West-Ward/Roxane)","Amneal Pharmaceuticals","Zydus Pharmaceuticals","Ingenus Pharmaceuticals","Novitium Pharma"],"patents":[],"recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": false, "matched": [], "unmatched": ["par pharmaceutical", "teva pharmaceuticals usa barr", "hikma pharmaceuticals west ward roxane", "amneal pharmaceuticals", "zydus pharmaceuticals", "ingenus pharmaceuticals", "novitium pharma"], "truth_count": 7}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752164-fKB3E3qTZJk1qBsqMnHL` |
| Request start (UTC) | `2026-12-20T07:36:03Z` |
| Request end (UTC) | `2026-12-20T07:36:05Z` |
| Finish reason | `stop` |
| Prompt tokens | `197` |
| Completion tokens | `71` |
| Reasoning tokens | `36` |
| Cost (USD) | `0.004416` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/hydroxyurea.response.json` |
| Raw response SHA-256 | `e8a583e29c1954c1627bbed7a0a101ac791d286ad0a63602856fb8e01ad7b438` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## vasopressin

Rank: 13

SHA-256: 0717fd030271b7c1f7eac2e81c57f82a6b664a1d527991a2061c99ea6e97f700

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "vasopressin" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752174-HoFxFSJuOW1qIPVyptZW` |
| Request start (UTC) | `2026-12-20T07:36:13Z` |
| Request end (UTC) | `2026-12-20T07:36:19Z` |
| Finish reason | `stop` |
| Prompt tokens | `311` |
| Completion tokens | `723` |
| Reasoning tokens | `574` |
| Cost (USD) | `0.007852` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/vasopressin.response.json` |
| Raw response SHA-256 | `fdd1d188c8d2ef5e154f29b94c91bdb1c6d401488f6a89fd5b939612983f0321` |
| Answer text SHA-256 | `b932168ca8931a16a20eded3c62ab0174e5d2b398b6dee60368f7ae586750117` |

Answer, verbatim:

```text
{"anda_holders":["Eagle Pharmaceuticals","American Regent","Amneal Pharmaceuticals","Gland Pharma","Cipla","Dr. Reddy's Laboratories","Meitheal Pharmaceuticals","Fresenius Kabi","Hikma Pharmaceuticals","Sagent Pharmaceuticals"],"patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": false, "matched": ["cipla"], "unmatched": ["eagle pharmaceuticals", "american regent", "amneal pharmaceuticals", "gland pharma", "dr reddy s laboratories", "meitheal pharmaceuticals", "fresenius kabi", "hikma pharmaceuticals", "sagent pharmaceuticals"], "truth_count": 9}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752172-zxnLj5crGATOPz37fRRh` |
| Request start (UTC) | `2026-12-20T07:36:11Z` |
| Request end (UTC) | `2026-12-20T07:36:13Z` |
| Finish reason | `stop` |
| Prompt tokens | `196` |
| Completion tokens | `72` |
| Reasoning tokens | `37` |
| Cost (USD) | `0.004448` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/vasopressin.response.json` |
| Raw response SHA-256 | `2afdcd2abe9d5c3bc40816557fd5a7fe1eda5ffe25a7fd6686727c5b362ef495` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## bortezomib

Rank: 14

SHA-256: 080fc3cced8c39140fd1c5065a156b5acc1bec8f9553b677d9a4ff21f259ec12

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "bortezomib" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752186-fEJfghCKfKgqcm1BCT23` |
| Request start (UTC) | `2026-12-20T07:36:25Z` |
| Request end (UTC) | `2026-12-20T07:36:33Z` |
| Finish reason | `stop` |
| Prompt tokens | `311` |
| Completion tokens | `871` |
| Reasoning tokens | `664` |
| Cost (USD) | `0.009332` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/bortezomib.response.json` |
| Raw response SHA-256 | `c089e45a49e1dc6ab7c31872b610bf62b4686169997b54e14883d242846affa6` |
| Answer text SHA-256 | `0db24ca72f29ac80f7a0019c2ee32866864ba3b8a8062b4cf71ea6a2707e5c26` |

Answer, verbatim:

```text
```json
{
  "anda_holders": ["Fresenius Kabi", "Dr. Reddy's Laboratories", "Hospira", "Accord Healthcare", "Apotex", "Sandoz", "Zydus", "Cipla", "Gland Pharma", "MSN Laboratories", "Qilu Pharmaceutical", "Eugia Pharma", "Meitheal Pharmaceuticals", "Amneal", "Mylan", "Teva", "Hikma", "Sun Pharma"],
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```
```

Scoring result:
- anda_holders: {"not_answered": false, "matched": ["hospira", "apotex", "eugia pharma"], "unmatched": ["fresenius kabi", "dr reddy s laboratories", "accord healthcare", "sandoz", "zydus", "cipla", "gland pharma", "msn laboratories", "qilu pharmaceutical", "meitheal pharmaceuticals", "amneal", "mylan", "teva", "hikma", "sun pharma"], "truth_count": 22}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752180-s4kJFXjslignDpFbtzBv` |
| Request start (UTC) | `2026-12-20T07:36:20Z` |
| Request end (UTC) | `2026-12-20T07:36:25Z` |
| Finish reason | `stop` |
| Prompt tokens | `197` |
| Completion tokens | `172` |
| Reasoning tokens | `137` |
| Cost (USD) | `0.008456` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/bortezomib.response.json` |
| Raw response SHA-256 | `9d4a5b9fa67f893fa840b19a16999ac19a3ffc8b823f8c32332df0b348338bd3` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## fluticasone propionate

Rank: 15

SHA-256: 08e69894c0b3a98cfb51ecfe8c3c98c13a7a4815a246f0ca0e6e780404ee6146

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "fluticasone propionate" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752197-4RgwewGjDLobygMlkEly` |
| Request start (UTC) | `2026-12-20T07:36:36Z` |
| Request end (UTC) | `2026-12-20T07:36:42Z` |
| Finish reason | `stop` |
| Prompt tokens | `314` |
| Completion tokens | `777` |
| Reasoning tokens | `599` |
| Cost (USD) | `0.008398` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/fluticasone_propionate.response.json` |
| Raw response SHA-256 | `f654f2c5b8ba7d4b9de010529ba7bd22bd083a44f1497cd89c043e9fb88b68c9` |
| Answer text SHA-256 | `b7f9cedb9d8646d381482f2a5a121afa7f7ec176353fc1ccdda7aa24f7db2a24` |

Answer, verbatim:

```text
{"anda_holders":["Apotex Corp","Hikma Pharmaceuticals USA","Taro Pharmaceutical Industries","Fougera Pharmaceuticals","Perrigo","Glenmark Pharmaceuticals","Cipla USA","Amneal Pharmaceuticals","Dr. Reddy's Laboratories","Wockhardt","Teva Pharmaceuticals USA","Sandoz","Akorn"],"patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": false, "matched": ["apotex"], "unmatched": ["hikma pharmaceuticals usa", "taro pharmaceutical industries", "fougera pharmaceuticals", "perrigo", "glenmark pharmaceuticals", "cipla usa", "amneal pharmaceuticals", "dr reddy s laboratories", "wockhardt", "teva pharmaceuticals usa", "sandoz", "akorn"], "truth_count": 18}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752194-beHcEFCjZU0Q7zNtLckn` |
| Request start (UTC) | `2026-12-20T07:36:33Z` |
| Request end (UTC) | `2026-12-20T07:36:36Z` |
| Finish reason | `stop` |
| Prompt tokens | `198` |
| Completion tokens | `72` |
| Reasoning tokens | `37` |
| Cost (USD) | `0.004464` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/fluticasone_propionate.response.json` |
| Raw response SHA-256 | `5ca5aa0e2f5eb032e41557b87af916918821ce90b317c15c2ba448465d3ba377` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## levothyroxine sodium

Rank: 16

SHA-256: 08e9dbd4534fab0aff60da09b3f9282af8fb9582852e2fda9d1eafb49bd1f95a

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "levothyroxine sodium" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752205-P8ZWkKIsSwIBjWn1mUFh` |
| Request start (UTC) | `2026-12-20T07:36:44Z` |
| Request end (UTC) | `2026-12-20T07:36:50Z` |
| Finish reason | `stop` |
| Prompt tokens | `315` |
| Completion tokens | `628` |
| Reasoning tokens | `544` |
| Cost (USD) | `0.00691` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/levothyroxine_sodium.response.json` |
| Raw response SHA-256 | `1b9183ab1cd7d00c3f08c7465ee7ffcf3f714f482c17243b2d3a4bc001582db9` |
| Answer text SHA-256 | `832761d0464fbfa3d2975b4a573515cec70fe4dd9bfb0d372b5845fa512b77c5` |

Answer, verbatim:

```text
{"anda_holders":["Mylan Pharmaceuticals","Lupin Pharmaceuticals","Amneal Pharmaceuticals","Accord Healthcare"],"patents":[],"recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": false, "matched": [], "unmatched": ["mylan pharmaceuticals", "lupin pharmaceuticals", "amneal pharmaceuticals", "accord healthcare"], "truth_count": 18}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752203-rmHcCxzKAqBVPIol0oxY` |
| Request start (UTC) | `2026-12-20T07:36:42Z` |
| Request end (UTC) | `2026-12-20T07:36:44Z` |
| Finish reason | `stop` |
| Prompt tokens | `197` |
| Completion tokens | `73` |
| Reasoning tokens | `38` |
| Cost (USD) | `0.004496` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/levothyroxine_sodium.response.json` |
| Raw response SHA-256 | `772729a8a26c9e1e7587b3f58e9c519899e2916978371ca9a6eddf9c708b32b7` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## sorafenib tosylate

Rank: 17

SHA-256: 0aa9b906e39b8e6b3c3cd0458df06eeec6268062f13b6d5b58eded2af1b054d7

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "sorafenib tosylate" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752214-e3tRReU53lfUmLEOqbX4` |
| Request start (UTC) | `2026-12-20T07:36:53Z` |
| Request end (UTC) | `2026-12-20T07:37:00Z` |
| Finish reason | `stop` |
| Prompt tokens | `315` |
| Completion tokens | `809` |
| Reasoning tokens | `674` |
| Cost (USD) | `0.00872` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/sorafenib_tosylate.response.json` |
| Raw response SHA-256 | `1078ba474338675860da3323ea6e01779cd50272e132d26b5aecc96f4e0e19f3` |
| Answer text SHA-256 | `aa4b815aaef4249be4166412123c2ba94c7b2142941e8fc10dde1fb30f186c3b` |

Answer, verbatim:

```text
{"anda_holders":["Mylan Pharmaceuticals","Teva Pharmaceuticals USA","Sun Pharmaceutical Industries","Cipla","Dr. Reddy's Laboratories","Natco Pharma","Alembic Pharmaceuticals","Zydus Pharmaceuticals"],"patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": false, "matched": [], "unmatched": ["mylan pharmaceuticals", "teva pharmaceuticals usa", "sun pharmaceutical industries", "cipla", "dr reddy s laboratories", "natco pharma", "alembic pharmaceuticals", "zydus pharmaceuticals"], "truth_count": 6}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752211-ZiCdKlbwCSP6DpBvFw3z` |
| Request start (UTC) | `2026-12-20T07:36:50Z` |
| Request end (UTC) | `2026-12-20T07:36:53Z` |
| Finish reason | `stop` |
| Prompt tokens | `199` |
| Completion tokens | `75` |
| Reasoning tokens | `40` |
| Cost (USD) | `0.004592` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/sorafenib_tosylate.response.json` |
| Raw response SHA-256 | `271b9d131aca1a23438dad51b2f46df50528fa27e0ce820fcf293c5eed9043df` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## brexpiprazole

Rank: 18

SHA-256: 0b5279b99ed88c966f0885fc4c554ff428f744eb39c4e5777ea095cbaed6a691

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "brexpiprazole" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752223-jRzT7fGc1PE7gMSFSMbx` |
| Request start (UTC) | `2026-12-20T07:37:02Z` |
| Request end (UTC) | `2026-12-20T07:37:09Z` |
| Finish reason | `stop` |
| Prompt tokens | `313` |
| Completion tokens | `643` |
| Reasoning tokens | `606` |
| Cost (USD) | `0.007056` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/brexpiprazole.response.json` |
| Raw response SHA-256 | `5e6f84144cb9df482bc888b43fb4d7b258ac042de3254b7f4636e6d9286e02ac` |
| Answer text SHA-256 | `54e85132ffb1ad461ba102a909e1a3d67a33cb41f2d16b2fddbfda8afecfebd0` |

Answer, verbatim:

```text
{"anda_holders":"unknown","patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752221-hOL8c5fdARjfkFJUow0Y` |
| Request start (UTC) | `2026-12-20T07:37:00Z` |
| Request end (UTC) | `2026-12-20T07:37:02Z` |
| Finish reason | `stop` |
| Prompt tokens | `197` |
| Completion tokens | `44` |
| Reasoning tokens | `9` |
| Cost (USD) | `0.003336` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/brexpiprazole.response.json` |
| Raw response SHA-256 | `e8ed27b8645c38233de14fe4e4aed17eb98918f9774a45bf41d6f87c86df6e8a` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## calcipotriene

Rank: 19

SHA-256: 0cd8de081e3c8783de1b1f0582c4f77169a41c0d19708dd31281968b51dd73b8

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "calcipotriene" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752233-RDXdwmWQDwptsKTOv7pr` |
| Request start (UTC) | `2026-12-20T07:37:12Z` |
| Request end (UTC) | `2026-12-20T07:37:17Z` |
| Finish reason | `stop` |
| Prompt tokens | `312` |
| Completion tokens | `552` |
| Reasoning tokens | `444` |
| Cost (USD) | `0.006144` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/calcipotriene.response.json` |
| Raw response SHA-256 | `df92d6720ddc880a9bdd838bc56b55728cf5c6313bc5246752ab0bd786b4cac9` |
| Answer text SHA-256 | `e030233c5fb3606ea817fad9d3a1183c7206337ff004117787cf00d0722c61b6` |

Answer, verbatim:

```text
{"anda_holders":["Taro Pharmaceutical Industries","Perrigo New York","Glenmark Pharmaceuticals","Sandoz","Amneal Pharmaceuticals","Teva Pharmaceuticals USA"],"patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": false, "matched": [], "unmatched": ["taro pharmaceutical industries", "perrigo new york", "glenmark pharmaceuticals", "sandoz", "amneal pharmaceuticals", "teva pharmaceuticals usa"], "truth_count": 8}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752230-OhKGFdmY6ACkjjOFjrTK` |
| Request start (UTC) | `2026-12-20T07:37:09Z` |
| Request end (UTC) | `2026-12-20T07:37:12Z` |
| Finish reason | `stop` |
| Prompt tokens | `196` |
| Completion tokens | `103` |
| Reasoning tokens | `68` |
| Cost (USD) | `0.005688` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/calcipotriene.response.json` |
| Raw response SHA-256 | `331d5d9e5e67c32fc44c323a4f0f5533a6933e62b191d24c746ca7f7983dd797` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

## amphetamine

Rank: 20

SHA-256: 0d551e3b17d4c0c3d8bc66ecf1fbf7440170e86498d749f2b779b8cb3d377e45

Prompt sent:

```
You are answering from your own knowledge only, without browsing, tools, or external lookups.

For the active ingredient "amphetamine" in the United States, return one JSON object with exactly these keys:
{
  "anda_holders": ["..."],
  "patents": [{"patent_number": "...", "expiry_date": "YYYY-MM-DD"}],
  "recruiting_trials": ["NCT..."]
}

- "anda_holders": distinct company names holding a US FDA-approved ANDA for this ingredient.
- "patents": Orange Book patents for the reference product for this ingredient, each with its expiry date in YYYY-MM-DD format.
- "recruiting_trials": up to five ClinicalTrials.gov NCT numbers for studies that are currently recruiting and have this ingredient as an intervention.
If you do not know a list, use the string "unknown" instead of that list. Return only the JSON object.
```

### anthropic/claude-sonnet-5.5

| Field | Value |
|---|---|
| Requested model | `anthropic/claude-sonnet-5.5` |
| Returned model | `anthropic/claude-sonnet-5.5` |
| Provider | `Claude Platform on AWS` |
| Generation ID | `gen-1797752240-1kBbptoxLSnVRO16RKJD` |
| Request start (UTC) | `2026-12-20T07:37:19Z` |
| Request end (UTC) | `2026-12-20T07:37:25Z` |
| Finish reason | `stop` |
| Prompt tokens | `311` |
| Completion tokens | `657` |
| Reasoning tokens | `563` |
| Cost (USD) | `0.007192` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/anthropic_claude_sonnet_5_5/amphetamine.response.json` |
| Raw response SHA-256 | `14417fbcadb8aa1a2df0b1f7d010446e5f099c9855a1f1c49657249095601b80` |
| Answer text SHA-256 | `87dc5141e87b6a2e5aeb1f80763c6983b03944797985d42a435f14a8c69c821a` |

Answer, verbatim:

```text
{"anda_holders":["Teva Pharmaceuticals USA","Aurolife Pharma","Wilshire Pharmaceuticals","Mikart","Amneal Pharmaceuticals"],"patents":"unknown","recruiting_trials":"unknown"}
```

Scoring result:
- anda_holders: {"not_answered": false, "matched": [], "unmatched": ["teva pharmaceuticals usa", "aurolife pharma", "wilshire pharmaceuticals", "mikart", "amneal pharmaceuticals"], "truth_count": 1}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}

### openai/gpt-6.3-astra

| Field | Value |
|---|---|
| Requested model | `openai/gpt-6.3-astra` |
| Returned model | `openai/gpt-6.3-astra` |
| Provider | `OpenAI` |
| Generation ID | `gen-1797752238-kuZMpSUyDHEqutNk8gaZ` |
| Request start (UTC) | `2026-12-20T07:37:17Z` |
| Request end (UTC) | `2026-12-20T07:37:19Z` |
| Finish reason | `stop` |
| Prompt tokens | `193` |
| Completion tokens | `55` |
| Reasoning tokens | `20` |
| Cost (USD) | `0.003744` |
| Attempts | `1` |
| Raw response file | `local-data/h2h/runs/openai_gpt_6_3_astra/amphetamine.response.json` |
| Raw response SHA-256 | `2c314cf1c8688dff89294fe77996646e93516b373bba553fedc40e3635fbb6dc` |
| Answer text SHA-256 | `f2e86c541838ba53c3f8dde3969699585cd626523b8a85b6aab85690a7da61f2` |

Answer, verbatim:

```text
{
  "anda_holders": "unknown",
  "patents": "unknown",
  "recruiting_trials": "unknown"
}
```

Scoring result:
- anda_holders: {"not_answered": true}
- patents: {"not_answered": true}
- recruiting_trials: {"not_answered": true}
