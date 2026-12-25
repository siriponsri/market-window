# Speed and accessibility budgets: results

Measured on 25 and 26 December 2026 by the rules in [the protocol](BUDGETS-PROTOCOL.md), on `https://market-window.srihangpiboon-siri.workers.dev`. Every trial is in the JSON files.

## Latest run, 26 December 2026: every budget passes

Site version `93c7ea3d-fa1a-457e-b700-0ea2a6bff93b`, 02:23 to 02:31 Bangkok time, 20 trials per language, no timeout. Data: [run 3](BUDGETS-RESULTS-SPEED-A11Y-3.json).

| Endpoint | Budget | Thai | English | Result |
|---|---|---|---|---|
| First dossier, p75 | 3,000 ms | 2,084 ms | 2,031 ms | pass |
| Reader transfer, largest trial | 1 MiB (1,048,576 bytes) | 677,691 bytes | 677,699 bytes | pass |
| Search feedback, p95 | 200 ms | 72 ms | 60 ms | pass |
| axe runs with a violation | 0 | 0 of 48 | 0 of 48 | pass |
| Pages with sideways scroll at 320 px | 0 | 0 of 12 | 0 of 12 | pass |

- One of the 40 first-dossier trials took longer than 3 s: 5,179 ms in Thai. The cause was not studied.
- The version released after this run (`9763027c`) changes only which edition name two working documents print. Speed was not measured again. The working-document pages are outside this protocol; they had 72 live axe views on `9763027c` with no violation.

## Speed, first run, 25 December 2026: all three budgets pass

Site version `f1dd716b-5c5f-437b-bb26-9ab4ce1c56fe`, 02:40 to 02:48 Bangkok time, 20 trials per language, no timeout. Data: [speed and first accessibility run](BUDGETS-RESULTS-SPEED-A11Y-1.json).

| Endpoint | Budget | Thai | English | Result |
|---|---|---|---|---|
| First dossier, p75 | 3,000 ms | 2,364 ms | 1,988 ms | pass |
| Reader transfer, largest trial | 1 MiB (1,048,576 bytes) | 657,769 bytes | 657,837 bytes | pass |
| Search feedback, p95 | 200 ms | 79 ms | 72 ms | pass |

- Four of the 40 first-dossier trials took longer than 3 s: 4,583 and 4,972 ms in Thai, 4,073 and 8,702 ms in English. The budget is a p75, so it passes, but one trial in ten took longer. The cause was not studied.
- The phone is simulated on one PC, from one place in Thailand. No real phone was measured.
- The site version `45d60ab7` differs from the measured one in the colour of four error and skipped-item styles and in one size token with the same value. Speed was not measured again.

## Accessibility: one defect found, fixed and measured again

| Run | Site version | axe runs | Runs with a violation | Sideways scroll at 320 px |
|---|---|---|---|---|
| 1 | `f1dd716b` | 96 | 3 | 0 of 24 |
| [2](BUDGETS-RESULTS-A11Y-2.json) | `45d60ab7` | 96 | 0 | 0 of 24 |

Run 1 failed the budget of no violation. On the Monitor page in dark mode, the red text of an error message was too dark. The page used a colour token that nobody had defined, so it kept the light-mode red. It now uses the palette's red for each theme, and `app/tests/css-tokens.test.ts` fails when a component uses an undefined token.

The message appeared because five of the eight Monitor views in run 1 could not load the watch list. The probable reason is the API's limit of 60 requests in 10 minutes for one address, which the measurement itself used up. The response codes were not recorded. In run 2 all eight views loaded the list. The error message was then forced in Thai and English, light and dark, at 390 and 1440 px: no violation in the eight views.

## Not covered

- axe-core finds only part of the possible problems. A screen-reader test by a person is still open.
- The dossier and evidence pages were measured for one drug, semaglutide.
