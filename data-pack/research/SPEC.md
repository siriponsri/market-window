# Research evidence edition v1

Market Window reads a public, offline projection of reviewed Patent-to-Pilot records. The wire contract is `mw-research/1.0.0`. The current edition is `research-v1`, from research revision `e20c7dfed9d15af15e8879b2230f47ed449c0f96`, available from 3 December 2026. The product reads this edition independently of G3 and the historical reveal route. [Governing plan](../../docs/plan/RESEARCH-PANE-PLAN.md)

## Reproduce

From the repository root, pass the reviewed lane checkout, revision and a fresh output directory. The approved selectors and original source and receipt pins are in [allowlist.json](allowlist.json).

```powershell
py -3 -I data-pack/research/export.py <lane-root> `
  --revision e20c7dfed9d15af15e8879b2230f47ed449c0f96 `
  --output <new-output-dir>
```

The exporter reads only named regular blobs from the pinned Git tree. It checks both original SHA-256 values before parsing. Each rule has a field ID and scope, an exact JSON pointer, keyed CSV column or source span, a separate receipt span, scalar type and disclosure policy. Fixed axes identify specific arms, leads and years. Author summaries paraphrase admitted context and selected source decisions. The three S3 contrast values are rounded to whole tablets for display. Other numeric values preserve the selected source leaves. The recipe produces deterministic UTF-8 and refuses private-path and credential-shaped content.

Exit 0 permits review and comparison of the produced bytes. Exit 2 produces a disposable projection with explicit withheld dependencies for diagnosis. Exit 1 means the recipe refused the request. Compare two complete exports before reviewing a pin change. A revision or dependency change requires an explicit allowlist review.

## Files and staging

[research-pack-v1.json](research-pack-v1.json) is the combined review artifact. Stage the five sealed files under [editions/research-v1](editions/research-v1/manifest.json). The manifest records the wire version, edition, research revision, availability date, compatible base digests, field IDs and separate source and receipt pins. Every member has its byte length and SHA-256. The two catalogs carry the licenced summaries. A field joins one source and one receipt by ID and supplies both exact locators. `NOTICE` carries attribution and redistribution boundaries.

From `app`, run `node scripts/stage-pack.mjs fixture both`. Set `MW_STAGE_DIR` to stage under an isolated directory. Each target gets `research/<manifest-sha256>/` beside its installed base and replay folders. Staging compares edition bytes against `app/pins.json`. Its default output is local build material. The exporter, combined review file and fictional fixtures stay outside the staged edition.

Default `npm run dev` and `npm run build` stage the optional research sidecar into `app/public/research` without replacing the installed base. Run `npm run preview` after the build. Builds with `MW_STAGE_DIR` use the staged files in that directory.

## Reader contract

Call `Backend.research.read({baseDigest, asOf, binding})`. Use the installed base manifest SHA-256 and import `RESEARCH_EDITION_AS_OF` from `app/src/lib/backend.ts` for a current pane. An earlier explicit date gives a historical projection. The readers filter field availability separately from its event period, retrieval date and study cutoff. A manifest mismatch rejects the edition. An absent optional edition yields `unavailable`. A missing support locator, mismatched source or receipt pin, unsupported enum or excluded public input withholds the field with an explicit reason.

Use `binding: null` for general research. Supply the selected case ID, spec ID and version, spec SHA-256 and packet SHA-256 to request WF005 case fields. The sealed [fields member](editions/research-v1/fields.json) supplies the demo identity and exact pins at `/header/binding`. Bind both digests for case use. A mismatch gives `STALE`, drops the current header and withholds the case values and citations. General research retains its own scope.

Use one label and independently show any status, original state, unit and null reason. Admission and support precede assigned review and synthetic ancestry. Preserve zero for a documented zero. Read both trace references together. Their hashes and locators identify bytes and record position; qualified review determines semantic and legal support.

The edition carries project-authored Thai admission summaries, NHSBSA PCA and EPD projections under OGL v3, aggregate FiNE-Patents counts with CC BY 4.0 attribution, and an authored census of official US grant facts. Thai raw rows and PatentsView abstract text stay outside the edition. PatentsView's restored archive terms remain unverified. WF005 and test fixtures are synthetic. [Attribution](editions/research-v1/NOTICE)

S6 records a synthetic scorer rehearsal. S7 and S7b retain their unscored aggregate counts and `NO_LOCKABLE_CASES` verdict. The 57 technical joins are scoped diagnostics. S7b quarantines all 18 bridge components and records zero candidate fits. See the integration receipt for selectors, checks and app handoff. [MW-RP-BE2](../../docs/receipts/MW-RP-BE2.md)

## Local workflow consumers

An explicitly selected WF005 query can use `Backend.dossier({caseId: "WF005"})` or `Backend.workflow.read({caseId: "WF005"})`. The readers resolve the case and its source packet independently from the sealed edition. Pass `sourceBinding` to the research pane. Pass the workflow's current P06 `handoff.binding` to evaluator, filing, scheduling and Studio actions. Dossier drug IDs keep their own scope.

Pass the same case query as `ModuleQuery.workflow` to request a workflow extension in Studio, Portfolio, Market, Regulatory, Patent or FTO. Supply a review period explicitly for worklist capacity. Optional schedule and filing plans carry their own case and packet binding. The Studio memo exposes its dated `document` controls and content, the edition inventory, and an explicit `memoVersion` lookup for prior editions. The workflow view supplies the admitted trace IDs and per-trace source and receipt references for downstream rendering.
