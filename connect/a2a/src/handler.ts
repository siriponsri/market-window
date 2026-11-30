import { randomUUID } from "node:crypto";
import {
  FTO_NOTICE, VERSION, artifact, progressInput, publicCase, scopeForSkill, scopes, startInput, taskInput,
  type Principal, type PublicCase, type Scope, type Selection, type Task,
} from "./contract.ts";
import type { z } from "zod";

type ErrorCode = "INVALID_REQUEST" | "FORBIDDEN" | "UNKNOWN_CASE" | "TASK_NOT_FOUND" |
  "IDEMPOTENCY_CONFLICT" | "INVALID_TRANSITION" | "CAPACITY_REACHED" | "INVALID_CATALOG";

export class TaskError extends Error {
  code: ErrorCode;
  constructor(code: ErrorCode) {
    super(code);
    this.code = code;
  }
}

type TaskRecord = {
  owner: string;
  source: PublicCase;
  task: Task;
  stop: AbortController;
};

function validated<T extends z.ZodType>(schema: T, input: unknown, failure: ErrorCode = "INVALID_REQUEST"): z.output<T> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new TaskError(failure);
  return parsed.data;
}

const keyOf = (selection: Selection) => JSON.stringify(selection);
const iso = (ms: number) => new Date(ms).toISOString();

function requireScope(principal: Principal, scope: Scope) {
  if (!principal.id || principal.id.length > 256 || !principal.scopes.has(scope)) throw new TaskError("FORBIDDEN");
}

export function createHandler(entries: readonly PublicCase[], clock: () => number = Date.now) {
  const catalog = new Map<string, PublicCase>();
  for (const input of entries) {
    const entry = validated(publicCase, input, "INVALID_CATALOG");
    const key = keyOf(entry.selection);
    const { cutoff } = entry.selection;
    const claims = new Set(entry.claims.map(({ claim_id }) => claim_id));
    if (catalog.has(key) || claims.size !== entry.claims.length ||
      entry.claims.some(({ published_on, evidence_through }) => published_on > cutoff || evidence_through > cutoff)) {
      throw new TaskError("INVALID_CATALOG");
    }
    catalog.set(key, entry);
  }

  const records = new Map<string, TaskRecord>();
  const requests = new Map<string, TaskRecord>();
  const ttl = 15 * 60 * 1000;
  const capacity = 1000;

  function active(task: Task) {
    return task.state === "submitted" || task.state === "working";
  }

  function stamp(task: Task, now: number) {
    return { revision: task.revision + 1, updated_at: iso(Math.max(now, Date.parse(task.updated_at))) };
  }

  function expire(record: TaskRecord, now: number) {
    if (active(record.task) && now >= Date.parse(record.task.expires_at)) {
      record.task = { ...record.task, ...stamp(record.task, now), state: "expired", artifact: null };
      record.stop.abort();
    }
  }

  function owned(principal: Principal, input: unknown, scope: Scope) {
    requireScope(principal, scope);
    const { task_id } = validated(taskInput, input);
    const record = records.get(task_id);
    if (!record || record.owner !== principal.id) throw new TaskError("TASK_NOT_FOUND");
    requireScope(principal, scopeForSkill[record.task.skill]);
    return record;
  }

  function findWorker(taskId: string) {
    const record = records.get(taskId);
    if (!record) throw new TaskError("TASK_NOT_FOUND");
    return record;
  }

  function observe(principal: Principal, input: unknown) {
    const record = owned(principal, input, scopes.read);
    expire(record, clock());
    return structuredClone(record.task);
  }

  return {
    caller: {
      start(principal: Principal, input: unknown) {
        requireScope(principal, scopes.start);
        const request = validated(startInput, input);
        requireScope(principal, scopeForSkill[request.skill]);
        const requestKey = JSON.stringify([principal.id, request.request_id]);
        const selectionKey = keyOf(request.selection);
        const now = clock();
        const prior = requests.get(requestKey);
        if (prior) {
          if (request.skill !== prior.task.skill || selectionKey !== keyOf(prior.source.selection)) {
            throw new TaskError("IDEMPOTENCY_CONFLICT");
          }
          expire(prior, now);
          return structuredClone(prior.task);
        }
        const source = catalog.get(selectionKey);
        if (!source) throw new TaskError("UNKNOWN_CASE");
        if (records.size >= capacity) throw new TaskError("CAPACITY_REACHED");
        const task: Task = {
          version: VERSION, task_id: randomUUID(), skill: request.skill, selection: source.selection,
          state: "submitted", stage: "queued", revision: 0, created_at: iso(now), updated_at: iso(now),
          expires_at: iso(now + ttl), artifact: null,
        };
        const record = { owner: principal.id, source, task, stop: new AbortController() };
        records.set(task.task_id, record);
        requests.set(requestKey, record);
        return structuredClone(task);
      },
      get: observe,
      resume: observe,
      cancel(principal: Principal, input: unknown) {
        const record = owned(principal, input, scopes.cancel);
        const now = clock();
        expire(record, now);
        if (record.task.state === "canceled") return structuredClone(record.task);
        if (!active(record.task)) throw new TaskError("INVALID_TRANSITION");
        record.task = { ...record.task, ...stamp(record.task, now), state: "canceled", artifact: null };
        record.stop.abort();
        return structuredClone(record.task);
      },
    },
    worker: {
      signal(input: unknown) {
        const { task_id } = validated(taskInput, input);
        const record = findWorker(task_id);
        expire(record, clock());
        return record.stop.signal;
      },
      progress(input: unknown) {
        const { task_id, stage } = validated(progressInput, input);
        const record = findWorker(task_id);
        const now = clock();
        expire(record, now);
        const { task } = record;
        if (task.state === "working" && task.stage === stage) return structuredClone(task);
        const required = task.state === "submitted" ? "projecting" : "assembling";
        if (!active(task) || stage !== required) throw new TaskError("INVALID_TRANSITION");
        record.task = { ...task, ...stamp(task, now), state: "working", stage, artifact: null };
        return structuredClone(record.task);
      },
      complete(input: unknown) {
        const { task_id } = validated(taskInput, input);
        const record = findWorker(task_id);
        const now = clock();
        expire(record, now);
        const { task } = record;
        if (task.state === "completed") return structuredClone(task);
        if (task.state !== "working" || task.stage !== "assembling") throw new TaskError("INVALID_TRANSITION");
        const result = validated(artifact, {
          version: VERSION, artifact_id: randomUUID(), task_id, skill: task.skill,
          ...record.source, kind: "public_evidence_reference", review_status: "draft",
          disclaimer: task.skill === "fto-prep" ? FTO_NOTICE : null,
        });
        record.task = { ...task, ...stamp(task, now), state: "completed", stage: "assembling", artifact: result };
        return structuredClone(record.task);
      },
    },
  };
}
