# MW-UXAUDIT receipt

29 November 2026 | D45 and D46 | Executor audit

**Decision.** Deliver [UX-AUDIT.md](../research/UX-AUDIT.md) to the planner as PRD input. Preserve the evidence engine, bilingual report and released read tooling. Rebuild the dossier-first interface. Resolve the historical reveal before reusing that walkthrough. Qualify the validator and user-scoped key handling before connecting public AI.

| Check | Status | Evidence |
| --- | --- | --- |
| Read-only code and design audit | PASS | Demo, landing, desktop, MWD, gateway and MCP reviewed. Ranked findings and migration map are in the report. |
| Historical pre-reveal behavior | FAIL | At the 2014 cutoff, Moxifloxacin's later approval locator appeared in both References and Sources while Show outcome was off. |
| Sampled WCAG controls | FAIL | Search boundary 2.52:1, 320 px reflow 325 px in both languages. Skip link, tab activation, queue movement and citation selection exercised by keyboard. Full AA assessment remains NOT_RUN. |
| Local performance | PASS, measured | Windows, Chromium 158, fresh contexts, three runs per entry. Median load event 288 ms for the HTTP demo, 553 ms for the landing and 981 ms for the file demo. Final data response median 448 ms on HTTP. No production performance claim. |
| Gateway and MWD tests | PASS | 39 passed together and exit 0. Base Python and repository virtual environment lacked pytest. Retried using isolated Python 3.12 with the gateway test requirements and JSON Schema, Playwright and PyMuPDF dependencies. One Starlette TestClient deprecation warning. |
| MCP runtime and native packages | NOT_RUN | MCP tests reviewed in source and the prior receipt records 10 passed. Current deployed MCP evidence workflow, Windows and macOS clean installations, live providers, BYOK and A2A require separate acceptance. |
| Paid API use | PASS | Zero calls and zero spend. |
| Publication | Handed to planner | Report and receipt written at the assigned paths. No Git commands, source changes, screenshots, commits or push. |

Initial repeated timing requests in the T3 preview timed out. The timing and keyboard checks were repeated in a separate headless Chromium context against the same local files.

**Next action.** The planner can use the ranked findings to define PRD acceptance for the one-input journey, reveal projection, accessible decision views and the key and task boundaries.
