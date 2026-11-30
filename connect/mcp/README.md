# Market Window public MCP connector

This Node 24+ connector reads a verified G1/G2 staging tree. Install the pinned dependencies with `npm ci --ignore-scripts --no-audit --no-fund` from this directory. Keep the repository checkout with the connector, since it imports the app's pack pins, verification and views.

## Run

Pass a staging root with `pack/` and `replay/default/` verified by the app release pins. The test suite copies the checked-in fixtures to the sibling `_scratch/g5/` directory. A named Track A 1.1.0 pack may be supplied for the optional parity case through `MW_G5_NAMED_PACK`. Verify its manifest against `app/pins.json`. [Pack contract](../../data-pack/SPEC.md).

```text
node src/cli.ts stdio <staged-web-root>
node src/cli.ts http <staged-web-root>
npm test
```

For stdio, configure the executable `node` and use absolute paths to `src/cli.ts` and the staging root in the argument list. The HTTP endpoint is `http://127.0.0.1:5186/mcp`. It accepts POST and validates Host and any supplied Origin against that exact authority. The server supports a stateless legacy path and a modern per-request path. External access and named-client qualification are pending G5 integration. [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http).

## Read contracts

`tools/list` returns the six typed tools and the mounted releases with their allowed horizons in `_meta["org.market-window/releases"]`. Each call supplies `release_id`, `manifest_sha256` and `horizon_months`. The two forecast horizons are 12 and 24 months; the historical default offers 24 months.

| Tool | Additional inputs and result |
|---|---|
| `search_drugs` | `query` (1 to 128 characters after trimming). Returns matching public names and IDs. Forecast hits use the app's 24-month search ranking and 50-hit cap. No query echo. |
| `get_queue` | Returns the selected horizon's M3 review slots in frozen order and the capacity. The verification weight is `selection_weight`. Historical default returns `not_available`. |
| `get_dossier` | `drug_id` as returned by search. Forecast dossiers include the selected window and its reachable citations with original numbers. Historical cases include the archived products, listed patent and two citations. |
| `get_sources` | `drug_id` and optional exact `citation_number`. Returns the visible claim ID, source edition, dates, hash, locator and rights. |
| `get_fto_checklist` | `drug_id`. Returns open verification questions and visible citations where available. Every response carries “Decision support only. Qualified counsel determines freedom to operate.” |
| `get_method_card` | Returns the frozen scope, queue rule, comparator arms, source and evaluation status. Historical default returns `not_available`. |

The four list tools accept optional zero-based `offset` and `limit` (default 10, maximum 25). Continue with `next_offset` and the same selection and filters. Search `total` counts visible matches while pages stop at the app's first 50. A null offset ends the page sequence. Calls and frames are capped at 16 KiB and successful tool results, including the text fallback, at 64 KiB.

The structured response and text fallback carry the same data. The release envelope identifies the resolved pack. An unresolved selection carries the mounted forecast pack's identity and a null horizon alongside the error. Invalid requests return a stable code and no input echo. Use “Model estimate (M3)” for the score. The selection weight concerns allocation of review slots.

The loader opens the exact pinned member inventory under `pack/` and `replay/default/`. Reveal payloads, sidecars and local company files reside outside those directories. The reference fixture tests both wire transports and compares fixed cases against the actual app web reader. See the receipt for the scope of G3, deployed and independent-client checks. [MW-G5-PREP receipt](../../docs/receipts/MW-G5-PREP.md).
