# Agent rules for Market Window

This repository is public. Everything committed is published immediately.

## Roles (owner decisions D42, D45, D46)

- Main planner and only reviewer: Claude Opus. Integrates to `main`.
- Co-planner: GPT-6.2 Astra (high), for scope and methodology decisions.
- Product Owner: Claude Sonnet 5.5 (medium), owns UI only: design, Svelte components, styling, copy and i18n (D51). Claude does not write back-end code or tests.
- Executors: GPT-6.2 Sol through Codex (xhigh for code that decides results or architecture, high otherwise). Codex owns all back-end code (readers, Rust, data, gateway, MCP, A2A, build and packaging) and all tests (unit, e2e, accessibility, overflow, parity) (D51).
- Exception (D127, owner, 22 Dec 2026, later than D51): Codex writes the interactive user manual page at `/manual/`, including its design, motion, styling, copy, screenshots and tests. Card effort is Sol Low. The Main (Claude Opus) reviews it. D51 still applies to the rest of the UI.
- Later rule for the cards in `docs/plan/COMPLETE-PLAN.md`: the owner's D114 (16 Dec 2026, recorded in the patent-to-pilot repository) lets executors build product UI from the Main's design. The approved executors for this goal are OpenCode Go, Codex and Claude Haiku. A Codex worker may therefore write the Svelte parts of these cards. The Main reviews them.
- Owner: approves outward-facing steps, spending and scope.

## How to work

1. One task card per session, on branch `mw/<card-id>` cut from `main`, in your own checkout.
2. Commit only your own files with explicit paths (never `git add -A`). Push your branch; only the planner merges to `main`.
3. Close every card with a receipt in `docs/receipts/<card-id>.md`: decision, evidence, failure or limitation, next action. The planner updates `HANDOFF.md`.
4. Project documentation is English. The product UI and sample correspondence serve Thai readers (Thai and English).
5. Planner evidence rule: every proposal or substantive claim cites a primary research paper and a named competitor or benchmark, with links, and says whether it is a measured head-to-head result, an external reference or an untested hypothesis.

## Hard rules

- Never commit secrets, API keys, `.env` files, personal data or private paths. Never read or print credentials.
- No paid API call, GPU rental or purchase without a recorded owner envelope.
- Open data only. Record each source's licence, redistribution and commercial-use terms, version and hash. Restricted data ships as a download recipe, not a copy.
- The LLM never forecasts. The registered model ranks; the LLM reads, explains, drafts and orchestrates deterministic tools. No LLM output is ground truth, and no LLM judge is used as ground truth.
- No legal, FTO, infringement or validity conclusions. No user-benefit or time-saving claims until a user study is approved and run.
- Do not commit third-party screenshots or copyrighted material.
- Keep em dashes and middle dots used as separators to a minimum in UI, reports, figures and slides. Use a sentence, comma, colon, parentheses or a line break. En dashes in numeric ranges are fine.
- Check rendered text for overflow in both Thai and English.
- No force-push, `git reset --hard`, `git clean` or history rewriting.
