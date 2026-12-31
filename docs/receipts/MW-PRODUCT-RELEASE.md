# Market Window public product release

31 December 2026

## Distribution

The default branch contains the web app, landing page, bilingual manual, captioned tour, Worker, pack tooling, document generator and MCP connector. The [README](../../README.md) provides the user and developer entry points. The [license](../../LICENSE) remains Apache-2.0. See the [notices](../../THIRD_PARTY_NOTICES.md) for separate terms.

The public package includes the fixture and the summary used to test the published comparison. Local deployments, credentials, generated production packs, PDF batches, private planning notes, raw study transcripts and the parent research project are outside this change. The existing hosted site stays on workers.dev.

## Reproduction check

A clean export of the candidate Git index was installed using the three npm lockfiles on Windows with Node 24. The app staged the five fictional medicines and the combined site builder completed with `--sample`.

| Check | Result |
| --- | --- |
| App Svelte check | 0 errors, 0 warnings |
| App unit tests | 590 passed, 28 skipped |
| Landing page Svelte check | 0 errors, 0 warnings |
| Landing page unit tests | 30 passed |
| Worker typecheck | Passed |
| Worker tests | 120 passed |

The Worker tests use mocks. npm reported blocked install scripts for esbuild and workerd in the Worker installation. Typechecking and the test suite completed under those defaults. No deployment, live paid inference, production pack regeneration, native desktop build or new visual acceptance run was part of this publication.
