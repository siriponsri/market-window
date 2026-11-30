# Market Window A2A contract draft v0.1.0

This package contains a versioned draft Agent Card for A2A 1.0 and a local in-memory reference handler. The card's `.invalid` URL is a placeholder. The handler runs in process with a supplied clock, an admitted public case catalog and a caller identity supplied by the host. [A2A specification](https://a2a-protocol.org/latest/specification/).

```text
npm ci --offline --ignore-scripts --no-audit --no-fund
npm test
npm run schema
```

The offline install requires the pinned Zod tarball in the npm cache. A normal `npm ci --ignore-scripts --no-audit --no-fund` can populate it. Run `npm run schema` to regenerate `contract-v0.1.schema.json`. Select a named definition in `$defs` when validating the card, request, task or artifact.

## Skills and caller access

| Skill | Required skill scope | Draft output |
|---|---|---|
| `launch-scenario-assistant` | `mw:public-launch:prepare` | Dated public evidence anchors for scenario review. |
| `fto-prep` | `mw:public-fto:prepare` | Dated public evidence anchors for counsel review, with the FTO notice. |

Supply the relevant skill scope plus the operation scope below. A future binding resolves the authenticated principal and scopes at its boundary. The test handler receives that trusted principal from the host. A submitted case is an exact release ID, edition, manifest SHA-256, drug, cutoff and horizon present in the admitted public catalog. Worker methods are for the trusted local runner.

## Task lifecycle

| Operation | Actor and behavior | Proposed A2A mapping |
|---|---|---|
| Start | Caller with `mw:tasks:start`. Creates `submitted/queued`. Repeating the same scoped UUID and request returns the same task at its current revision. A case or skill change with that UUID is a conflict. | `SendMessage` with a data part. |
| Progress | Worker. Moves to `working/projecting` then `working/assembling`. A repeated stage is idempotent. | `GetTask` exposes the latest stage. |
| Resume | Owner with `mw:tasks:read`. Reattaches to the existing task ID and returns its latest revision. | `GetTask` on the original ID. |
| Cancel | Owner with `mw:tasks:cancel`. An active task becomes `canceled`, aborts the worker signal and retains its terminal record. A second cancellation returns that record. | `CancelTask` binding behavior will be qualified against the selected TCK. |
| Complete | Worker. After `assembling`, creates one artifact from the original case. Late completion after cancellation or expiry fails. | Completed `Task` with an `Artifact` data part. |
| Expire | An active task at or beyond 15 minutes expires on the next observed operation. This aborts the worker signal and retains the record with local state `expired`. | The future binding will map local expiry to a standard terminal state with a reason. |

Cross-user lookups return the same error as an unknown ID. The process tracks up to 1,000 start requests and retains terminal records and request IDs until restart. Production requires persistent lifecycle and dispatch records.

The artifact repeats the pinned selection and contains bounded claim IDs, source IDs, editions, hashes, locators and dates from the original case. The reference artifact has draft review status. Its FTO notice is “Decision support only. Qualified counsel determines freedom to operate.” G4 owns semantic validation, operational scopes, billable dispatch and qualification of the two skills. Remote deployment, authentication integration, independent-client exchange and the A2A TCK are NOT_RUN. [MW-G5-PREP receipt](../../docs/receipts/MW-G5-PREP.md).
