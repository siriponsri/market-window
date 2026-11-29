import { beforeEach, expect, it, vi } from "vitest";
import { mockIPC } from "@tauri-apps/api/mocks";
import { createBackend } from "../src/lib/backend.ts";

beforeEach(() => {
  vi.stubGlobal("window", {});
});

it("routes desktop defaults and reveal to separate commands with the selected case ID", async () => {
  const calls: [string, unknown][] = [];
  mockIPC((command, args) => {
    calls.push([command, args]);
    return command;
  });
  const backend = createBackend();
  expect(backend.kind).toBe("desktop");
  const id = "U:A8910SQJ1U";
  await backend.replayCases();
  await backend.replayCase(id);
  expect(calls.map(([command]) => command)).toEqual(["list_replay_cases", "open_replay_case"]);
  await backend.reveal(id);
  expect(calls[1][1]).toEqual({ caseId: id });
  expect(calls[2]).toEqual(["reveal_replay_case", { caseId: id }]);
});
