# Market Window G3 interface v1

The wire version is `mw-g3/1.0.0`. The active base stays the verified G2 pack. G3 adds optional sidecars and uses the same response envelope for the web and local desktop command APIs. Dossier route slugs are `market`, `scout`, `competitor`, `scientific`, `regulatory`, `patent`, `fto`, and `studio`. Portfolio uses `#/portfolio`.

## Commands

Use the TypeScript contract in [g3/index.ts](../../app/src/lib/g3/index.ts). The two entry points are `readModule({drugId,module,territory,release,cutoff,horizon})` and `runLocalAction({module,action,payload})`. Omit `drugId` for portfolio-wide requests. The base release ID, version or manifest digest may select the installed release. Historical replay uses the separate G2 decide-first journey. A G3 view returns status, projected rows, units, source references, open tasks and edition. Validation failures return code, field, row ID and message. Local actions include import, confirm, calculate, copy, assign, verify, lock, exportReferral and explicit remove.

Each sibling exports a named `adapter: LaneAdapter` from `app/src/lib/g3/b/index.ts` or `app/src/lib/g3/c/index.ts`. The Rust lane hook takes the corresponding query/action as `&serde_json::Value`, verified edition and members in `&super::LaneContext`, and, for actions, the local record store as `&mut super::LocalRecords`. Hook names are `read_module` and `run_local_action`; each returns `serde_json::Value` with the shared wire shape. The G3A registrar connects each hook when its owner supplies it.

## Sidecars

`manifest.json` inventories admitted lanes with SHA-256 pins for their own `manifest.json`. Each lane manifest uses `mw-g3/1.0.0`, a lane, edition, as-of date, compatible base manifest SHA-256 digests, rights, and size and SHA-256 for each direct JSON member. The registrar verifies compatibility, scope and hashes before passing members to a lane. G2 still opens when a G3 sidecar is absent. Use a new edition and reviewed digest for each change. Preserve old editions and their base digest with any recorded decision.

The lane A examples are fictional inputs derived from [the Thai synthetic fixtures](../thai/README.md). Their expectations are outside runtime projections.

- [Portfolio](a/portfolio.json) includes an import action with first-line headers and original physical lines. The four required states are known, duplicate, ambiguous and unmatched.
- [Scout](a/scout.json) contains confirmed and incomplete-search inputs and hand-checkable expectations. Runtime W uses the complete installed frozen roster.
- [Studio](a/studio.json) contains the three scenario variants. Monetary values are decimal strings, and each scenario has an explicit period, currency, unit and selling months.

Local imports and assumptions stay within the local record store. A referral export is a local allowlisted preview. Decision support only. Qualified counsel determines freedom to operate.

## Runtime and fixture scope

The forecast cutoff in the request selects the pinned G2 base. Track A module evidence defaults to the sidecar assembly date. An optional `evidenceCutoff` can select an earlier current-dossier evidence view. Evidence readers apply the effective date before projecting rows and references. Lane B accepts `ALL` for a cross-country view and uses the same current evidence rule for the five explicitly fictional dossier IDs. Historical decide-first replay always uses its separate G2 API and pins.

Both 12- and 24-month Scout horizons are supported. The reader copies the released rank and queue interpretation from the verified base and calculates W across the full eligible horizon. The first-run screen selects 24 months. The named Track A 24-month finafloxacin dossier has W = 1040/1300. Two separately labelled fictional review cases reproduce the 65-point and 40-to-65-point examples there. Their rows are absent from the global candidate roster.

The web build loads `g3/<registrar SHA-256>/manifest.json`. Staging verifies all lane bytes before atomically renaming the new verified directory into that digest path. Staging keeps older installed digest directories available to their pinned app versions. Use a fresh staging folder when building a distribution intended to carry one edition. Desktop uses the same pins and verified embedded bytes by default. Set `MW_G3_DIR` to the staged digest directory for an explicit desktop development override.

For references and local review, each module receives only its requested projection. G3 requests fetch fixed public asset paths and never put private import identifiers in URLs. The desktop renderer persists local data in WebView storage and passes only the required calculation or lane record map to local Tauri handlers. Portfolio and scenario actions keep validated field or row IDs on failures. Scenario copies get a distinct ID with source ID and version recorded. The 12- and 24-month windows reuse the released M3 values and stay separate from any optional preference run.

## Dossier module host props

The first published host props are `mw-g3/view-props/1.0.0`. Round 2 uses `mw-g3/view-props/1.1.0`. The wire envelope and pinned sidecars retain `mw-g3/1.0.0`.

The host defaults to `ALL` for Market, Competitor and Regulatory when it adopts the Round 2 props. The same fixture has US market series, Thai awards, Singapore competitor roles and four regulatory jurisdictions. Readers still preserve jurisdiction and source per row. Other module routes default to `TH`. Both shared validators restrict `ALL` to lane B.

The Round 2 `ViewProps` adds `territory`, `evidenceCutoff` and `release`. The last two are available for an eligible loaded projection. `evidenceCutoff` is the effective ISO date used for evidence projection. `release` is that view's verified edition ID. Regulatory can pass `{drugId, territory, cutoff: evidenceCutoff, release}` as the payload of a local `exportReferral` action. It can enable its preview when both fields are available. The active projection checks scope before export.

Consumers are the dossier `ModuleHost` and all registered G3 components. Existing views can ignore the additional props. The UI owner can get the default scope from `defaultModuleTerritory(module)` and derive the props with `moduleViewScope(summary.kind, query, view)` in `app/src/lib/g3/a/registry.ts`. Pass the query that produced the loaded view. Regulatory can adopt the props when its preview control is added. The production reader API and pack pins use their existing versions.

The cross-case Patent entry proposed for the shell is `#/patent` (`PATENT_REPLAY_ROUTE`). Query `module: "patent"` with `territory: "TH"` and omit `drugId` on the current Track A base. The existing web and native reader projects the pinned public replay's 17 US grant leads across six cases and the corresponding unresolved Thai lookups. The plan's historical cutoff rules still apply. The UI owner connects the global entry.
