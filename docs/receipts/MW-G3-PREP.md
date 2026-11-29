# MW-G3-PREP | Dispatch preparation

29 November 2026. GPT-6.2 Astra high, co-planner. **Ready for Opus review.** G3 execution still awaits the owner's resume decision.

| Deliverable | What to review |
|---|---|
| [One-day dispatch plan](../plan/G3-PLAN.md) | Three paired lanes, six cards, eight module fixtures, portfolio import, eleven source entries, three dry-run query templates, writer boundaries and the 20:00 checkpoint. |
| [Owner decisions](../plan/G3-APPROVALS.md) | Six choices with recommended replies, costs, risks and fallback behavior. Prior D49/D50 decisions are separate. |
| [Executor questions](../plan/G3-QUESTIONS.md) | Sixteen defaults covering schema, identity, arithmetic, evidence eligibility, rights, concurrency and integration. |

**Evidence.** Used the active [handoff](../../HANDOFF.md), [role rules](../../AGENTS.md), [product](../../PRODUCT.md), [design](../../DESIGN.md), [PRD](../prd/PRD-v2.md), [feasibility](../research/FEATURE-FEASIBILITY.md), [UX audit](../research/UX-AUDIT.md), [stack study](../research/TECH-STACK.md), [pack spec](../../data-pack/SPEC.md), [app checks](../../app/README.md) and preceding card receipts. G1 supplies frozen capacity, G2-DATA the replay/name inputs, G2-UI the shell, G2-UI2 the revised wording and G2-BE the tested readers. Inspected actual route names and file ownership. The predecessor EVP receipt records 17 grant leads and six development-case gaps. These are historical observations.

**Publisher checks.** Checked [CMS](https://data.medicaid.gov/dataset/158a1baa-5506-400a-8ec3-97756f0b0536), [e-GP](https://data.go.th/dataset/egp-contact-2568), [HSA](https://data.gov.sg/datasets/d_767279312753558cbf19d48344577084/view), [World Bank](https://data.worldbank.org/indicator/SH.STA.DIAB.ZS), the FDA catalogues, ASEAN document, ChEMBL API docs, trial registry terms, Google table description and Google Cloud cost controls linked in the plan. The e-GP catalogue did not identify the CC version. A HEAD request for the linked July 2026 SDUD 2025 CSV returned no Content-Length. The plan records scoped sizes where total bytes are unknown. Current BigQuery table size and partitioning remain runtime metadata.

**Checks and limits.** Documentation-only card. Static acceptance checks cover the word ceiling, paths and local links, required numbers, module coverage, card IDs and decision counts. Software tests, live adapter acquisition, BigQuery dry-runs, billed queries, Claude capacity and product acceptance are NOT_RUN on this card. No paid API calls, credentials, source assets, Git operations or external publication. KEYCHECK has a separate owner. No projected account-reset time was assumed.

**Next action.** Opus reviews the three documents against PRD §4, records the actual A01 to A06 replies and starts the first wave only within the approved scope. The shared handoff belongs to Opus.
