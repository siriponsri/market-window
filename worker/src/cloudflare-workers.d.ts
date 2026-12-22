declare module "cloudflare:workers" {
  export class DurableObject<Env> {
    constructor(state: import("./monitor/ledger").LedgerState, env: Env);
  }
}
