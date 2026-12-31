# Market Window public MCP connector

This Node 24+ connector reads a verified G1/G2/G3 staging tree. Install the pinned dependencies with `npm ci --ignore-scripts --no-audit --no-fund` from this directory. Keep the repository checkout with the connector, since it imports the app's pack pins, verification, views and G3 evidence adapters.

## Run

Pass a staging root with `pack/`, `replay/default/` and `g3/<pin>/` verified by the app release pins. The test suite copies the checked-in fixtures to the sibling `_scratch/g5/` directory. A named Track A 1.1.0 pack may be supplied for the optional parity case through `MW_G5_NAMED_PACK`. The example below stages the fictional pack from the repository root in a POSIX shell. Replace `fixture` with the path to a pinned release pack when needed. The tree is staged with the app's own script, which honours `MW_STAGE_DIR`, so `app/public` is never touched:

```text
cd app
MW_STAGE_DIR=../local-data/mcp node scripts/stage-pack.mjs fixture web
```

The staged web root is then `local-data/mcp/web` under the repository root. Run the connector commands below from `connect/mcp` and substitute your absolute paths. Verify its manifest against `app/pins.json`. [Pack contract](../../data-pack/SPEC.md).

```text
node src/cli.ts stdio <staged-web-root>
node src/cli.ts http <staged-web-root>
npm test
MW_G5_REAL_STAGE=<staged-web-root> npm test
node smoke-client.mjs <staged-web-root>
```

For stdio, configure the executable `node` and use absolute paths to `src/cli.ts` and the staging root in the argument list. The HTTP endpoint is `http://127.0.0.1:5186/mcp`. It accepts POST and validates Host and any supplied Origin against that exact authority. The server supports a stateless legacy path and a modern per-request path. The connector hashes every pinned G3 member against `app/pins.json` before it serves anything; a changed byte stops the start. The smoke client is not a qualification suite; it only shows one round trip. [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http).

## Client configuration

A caller may leave out `release_id` and `manifest_sha256`. The server then reads the current public release and names it in the reply. In the first trial both were required, and Claude Code stopped because a model cannot see the release list in `_meta`. A supplied id or digest is still checked exactly.

Claude Code. A Haiku session read real rows through this server on 24 December 2026:

```text
claude mcp add market-window -- node /absolute/path/to/market-window/connect/mcp/src/cli.ts stdio /absolute/path/to/market-window/local-data/mcp/web
```

Codex CLI. A GPT-6 Luna session read the same rows on 24 December 2026. Add to `~/.codex/config.toml`:

```toml
[mcp_servers.market-window]
command = "node"
args = [
  "/absolute/path/to/market-window/connect/mcp/src/cli.ts",
  "stdio",
  "/absolute/path/to/market-window/local-data/mcp/web",
]
```

## Read contracts

`tools/list` returns the seven typed tools and the mounted releases with their allowed horizons in `_meta["org.market-window/releases"]`. Each call supplies `horizon_months` and may supply `release_id` and `manifest_sha256`. The two forecast horizons are 12 and 24 months; the historical default offers 24 months.

| Tool | Additional inputs and result |
|---|---|
| `search_drugs` | `query` (1 to 128 characters after trimming). Returns matching public names and IDs. Forecast hits use the app's 24-month search ranking and 50-hit cap. No query echo. |
| `get_queue` | Returns the selected horizon's M3 review slots in frozen order and the capacity. The verification weight is `selection_weight`. Historical default returns `not_available`. |
| `get_dossier` | `drug_id` as returned by search. Forecast dossiers include the selected window and its reachable citations with original numbers. Historical cases include the archived products, listed patent and two citations. |
| `get_sources` | `drug_id` and optional exact `citation_number`. Returns the visible claim ID, source edition, dates, hash, locator and rights. |
| `get_fto_checklist` | `drug_id`. Returns open verification questions and visible citations where available. Every response carries “Decision support only. Qualified counsel determines freedom to operate.” |
| `get_method_card` | Returns the frozen scope, queue rule, comparator arms, source and evaluation status. Historical default returns `not_available`. |
| `get_evidence` | `drug_id` and `module` (`market`, `competitor`, `scientific`, `regulatory`, `patent`, `fto`). Returns the same prepared rows the app's Market, Competitor, Scientific, Regulatory, Patent and FTO pages show for that drug: row kind, remaining fields, per-row source id, edition, sha256, locator, URL and licence, the open tasks, and `total` plus `next_offset`. Rows are paged; a row is never cut. A module without rows returns `not_available` and says that a missing record proves nothing. The `patent` and `fto` modules always carry the FTO notice. |

The five list tools accept optional zero-based `offset` and `limit` (default 10, maximum 25). Continue with `next_offset` and the same selection and filters. Search `total` counts visible matches while pages stop at the app's first 50. A null offset ends the page sequence. Calls and frames are capped at 16 KiB and successful tool results, including the text fallback, at 64 KiB.

The structured response and text fallback carry the same data. The release envelope identifies the resolved pack. An unresolved selection carries the mounted forecast pack's identity and a null horizon alongside the error. Invalid requests return a stable code and no input echo. Use “Model estimate (M3)” for the score. The selection weight concerns allocation of review slots.

The loader opens the exact pinned member inventory under `pack/`, `replay/default/` and `g3/<pin>/`. The G3 evidence comes from the app's own lane adapters, so the connector serves no invented rows; the sample synthetic fixtures never appear in a real release. Reveal payloads, sidecars and local company files reside outside those directories. The reference fixture tests both wire transports and compares fixed cases against the actual app web reader. See the receipt for the scope of G3, deployed and independent-client checks. [MW-G5-PREP receipt](../../docs/receipts/MW-G5-PREP.md).
