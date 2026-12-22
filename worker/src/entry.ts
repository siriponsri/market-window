import { DurableObject } from "cloudflare:workers";
import { MonitorLedger as Ledger, type LedgerState } from "./monitor/ledger";
import type { WorkerEnv } from "./types";

export { default } from "./index";

export class MonitorLedger extends DurableObject<WorkerEnv> {
  private readonly ledger: Ledger;

  constructor(state: LedgerState, env: WorkerEnv) {
    super(state, env);
    this.ledger = new Ledger(state, env);
  }

  fetch(request: Request): Promise<Response> {
    return this.ledger.fetch(request);
  }
}
