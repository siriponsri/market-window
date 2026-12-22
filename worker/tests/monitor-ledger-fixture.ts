import { DatabaseSync } from "node:sqlite";
import { MonitorLedger, type LedgerBinding, type LedgerState } from "../src/monitor/ledger";
import type { WorkerEnv } from "../src/types";

export function mockLedger(env: WorkerEnv, db = new DatabaseSync(":memory:")): LedgerBinding {
  let pending = Promise.resolve();
  const state: LedgerState = {
    storage: {
      sql: {
        exec<T>(query: string, ...args: (string | number | null)[]): Iterable<T> {
          const stmt = db.prepare(query);
          if (query.startsWith("SELECT")) return stmt.all(...args) as T[];
          stmt.run(...args);
          return [];
        },
      },
      transactionSync<T>(callback: () => T): T {
        db.exec("BEGIN");
        try {
          const result = callback();
          db.exec("COMMIT");
          return result;
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
      },
    },
    blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T> {
      const result = pending.then(callback);
      pending = result.then(() => {}, () => {});
      return result;
    },
  };
  const ledger = new MonitorLedger(state, env);
  return { idFromName: () => ({}), get: () => ({ fetch: (request) => ledger.fetch(request) }) };
}
