# G5 | Exchange dossiers with other agents

30 November 2026, Bangkok time. The owner released G5 preparation alongside G3. G5 exit depends on G1 and G4. Use the public pack and the shared app projection for reads. Identify the exact pack edition in each tool response and A2A artifact. [PRD §§2, 5, 6, 8, 10 and 11](../prd/PRD-v2.md), [G5 preparation receipt](../receipts/MW-G5-PREP.md).

## Dispatch cards and write map

Only MW-G5-PREP has been dispatched. Later cards describe proposed ownership for planner confirmation. Each executor owns its named receipt. The planner integrates.

| Card | Owner and dependency | Files and acceptance |
|---|---|---|
| MW-G5-PREP | Codex Sol xhigh. G1/G2; parallel with G3. | `connect/mcp/**`, `connect/a2a/**`, this plan and the card receipt. Six bounded public MCP reads, stdio and loopback HTTP, app parity and negative disclosure tests, and a local A2A lifecycle draft. ReproZip motivates the manifest binding and reproducible fixtures. The predecessor six-tool registry is the external baseline for the tool inventory and bounded reads. [Paper][repro], [benchmark][registry] |
| MW-G5-PUBLIC | Proposed Codex Sol high. Integrated public G3 projection and G4 exit. | Connector integration under `connect/mcp/**`. Qualify the selected stdio client, remote Streamable HTTP client, and REST/function adapter against the same discovery, search, dossier and exact-source journey. Include the tool-disabled screen journey and saved PDF with the UI owner. ReproZip informs the pinned inputs, client version and run capture. The predecessor registry supplies the response-parity baseline. [Paper][repro], [benchmark][registry] |
| MW-G5-TASK | Proposed Codex Sol xhigh for lifecycle and auth; Sol high for client integration. G4 validation, owned tasks and spend controls. | Add the binding under `connect/a2a/**`. Exercise an owned task and cancellation with an independent client and the applicable TCK. Verify persisted idempotency, no repeat dispatch after uncertain billing, caller isolation and claim anchors on imported artifacts. Amershi et al. inform control and progress. ALCE informs the evidence-support gate in G4. [Interaction paper][hax], [citation paper][alce], [A2A TCK][tck] |
| MW-G5-SHARE | Proposed Product Owner for interface and Codex Sol high for pack plumbing and tests. G4 and integrated projection. | Planner assigns the app paths before dispatch. Preview a scoped .mwpack for a specified audience, verify rights and digest, import into the matching dossier and test recovery from a corrupt candidate. Use Amershi et al. for explicit user control and the LOE-Bench versioned pack for identity and provenance checks. [Paper][hax], [benchmark][pack] |

These references motivate design and acceptance criteria. The checks below use local fixtures. Independent-client, deployed and head-to-head results require their own receipts.

## Acceptance fixtures

| Fixture | Required result | Evidence basis |
|---|---|---|
| Staged G2 fixture and named Track A release | Discover exactly the six reads. Match the app's ordered case, rank, window and reachable citation fields for fixed drugs. Test stable pages, exact citation lookup, digest mismatch and unsupported horizon. | ReproZip for reproducible inputs and the released registry for read names, provenance and paging. [Paper][repro], [benchmark][registry] |
| G2 historical replay default, including Moxifloxacin | Exercise all six reads, including missing queue and method data. Compare the public fields with the app defaults. Make later source and reveal-shaped requests, and check that actual later payload values, outcome counts and reveal digests never appear. | Amershi et al. inform control of disclosure. The predecessor audit supplies the concrete leak reproduction. [Paper][hax], [benchmark][registry] |
| Synthetic company fixtures and an instruction-bearing source record | Look for unique portfolio, sales, price, cost, filename and scenario sentinels in both transports, errors and A2A task results. Reject arbitrary task fields and foreign dossier selectors. Treat verified source text as data. | ALCE supplies a reference for citation support. The predecessor audit gives the gateway and connector boundary. [Paper][alce], [benchmark][registry] |
| Local owned task with a fixed clock | Start, advance, read progress, resume the same task and complete or cancel. Expire an active task, return a stable terminal record, reject a late completion and hide another user's task. Repeated start with the same key keeps one task. | Amershi et al. inform progress and correction. The applicable A2A TCK and a separate client are required for protocol claims. [Paper][hax], [benchmark][tck] |

## Client matrix v0.1

Transport entries are proposed journeys. Eligibility, client version and display behavior are unverified. Evidence for every row is pending a pinned client run. Reuse the predecessor registry journey and record versions and inputs as in ReproZip. [Paper][repro], [benchmark][registry].

| Client | Candidate transport and journey | Eligibility | Result |
|---|---|---|---|
| Codex CLI | stdio discovery, search, dossier and exact source (PRD §11 first local candidate) | Unverified | NOT_RUN |
| ChatGPT | Remote Streamable HTTP or screen-only | Unverified | NOT_RUN |
| Claude web | Remote Streamable HTTP | Unverified | NOT_RUN |
| Claude Desktop | Local stdio | Unverified | NOT_RUN |
| Claude Code | Local stdio | Unverified | NOT_RUN |
| Gemini CLI | Local stdio | Unverified | NOT_RUN |
| Grok API | REST/function adapter | Unverified | NOT_RUN |
| OpenBot | Local stdio candidate | Unverified | NOT_RUN |
| Independent A2A client | Binding and version after G4, with the matching TCK | Unverified | NOT_RUN |

## Dependencies at G5 exit

- G3 must publish a release-pinned public adapter through `app/src/lib/g3/index.ts`, with rights, date and source scope enforced. Qualify checklist and source parity using that adapter. [ReproZip paper][repro], [registry benchmark][registry].
- G4 must qualify the two proposed skills, establish authenticated principals and an owned persistent task store, make spend reservations and uncertain dispatch recovery observable, and bind the validator's checks to release and claim IDs. The local transitions are acceptance fixtures for that integration. [Amershi et al.][hax], [ALCE paper][alce], [A2A TCK][tck].
- Close G5 after the planner sees independent stdio and remote HTTP evidence paths, a canceled owned A2A task, a matching artifact and scoped-pack import in the app, and a client matrix with every unqualified row. [ReproZip paper][repro], [registry benchmark][registry], [A2A TCK][tck].

[repro]: https://www.usenix.org/conference/tapp13/technical-sessions/presentation/chirigati
[hax]: https://www.microsoft.com/en-us/research/wp-content/uploads/2019/01/Guidelines-for-Human-AI-Interaction-camera-ready.pdf
[alce]: https://aclanthology.org/2023.emnlp-main.398/
[registry]: ../research/UX-AUDIT.md
[tck]: https://github.com/a2aproject/a2a-tck
[pack]: https://doi.org/10.5281/zenodo.24629100
