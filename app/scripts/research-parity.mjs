// Usage: node scripts/research-parity.mjs <mw-app-json executable> <staged dir>
import { deepStrictEqual, equal } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { MissingResearchPack, readResearch } from "../src/lib/research/reader.ts";
import { emptyWorkflowRecords, projectWorkflow, runWorkflow } from "../src/lib/workflow/integration.ts";
import { app, fixture, fixtureBase, installedPins, productionDir, reader, releaseQuery } from "../tests/research/fixtures.ts";

const [binary, stage] = process.argv.slice(2);
if (!binary || !stage) throw new Error("Pass mw-app-json and the isolated staging root");
const stagedWeb = join(resolve(stage), "web", "research", installedPins.research);
const stagedDesktop = join(resolve(stage), "desktop", "research", installedPins.research);
const appPins = join(app, "pins.json");
for (const name of ["manifest.json", "fields.json", "sources.json", "receipts.json", "NOTICE"]) {
  const original = readFileSync(join(productionDir, name));
  deepStrictEqual(readFileSync(join(stagedWeb, name)), original);
  deepStrictEqual(readFileSync(join(stagedDesktop, name)), original);
}
let cases = 0;
async function compare(query, webReader, pin, nativeDir, pinFile, expectedState) {
  const expected = await readResearch(webReader, pin, query, installedPins.packs["replay-v1"]);
  equal(expected.state, expectedState);
  const native = spawnSync(resolve(binary), [fixtureBase, pinFile, "research-read", JSON.stringify(query), nativeDir],
    { encoding: "utf8", maxBuffer: 12 * 1024 * 1024 });
  if (native.error) throw native.error;
  if (native.status !== 0) throw new Error("Native parity command failed with exit " + native.status);
  deepStrictEqual(JSON.parse(native.stdout), expected);
  cases++;
}

const scratch = mkdtempSync(join(tmpdir(), "mw-research-parity-"));
try {
  for (const binding of [
    null, releaseQuery.binding, { ...releaseQuery.binding, specSha256: "7".repeat(64) },
    { ...releaseQuery.binding, packetSha256: "7".repeat(64) },
  ]) {
    await compare({ ...releaseQuery, binding }, reader(stagedWeb), installedPins.research, stagedDesktop, appPins, "partial");
  }
  await compare({ ...releaseQuery, asOf: "2026-12-02" }, reader(stagedWeb), installedPins.research, stagedDesktop, appPins, "unavailable");
  await compare({ ...releaseQuery, baseDigest: "f".repeat(64) }, reader(stagedWeb), installedPins.research, stagedDesktop, appPins, "incompatible");
  await compare(releaseQuery, async () => { throw new MissingResearchPack(); },
    installedPins.research, join(scratch, "absent"), appPins, "unavailable");

  const variants = [
    ["current", () => {}],
    ["general", (seed) => { seed.query.binding = null; }],
    ["stale-case", (seed) => { seed.query.binding.caseId = "FIXTURE-other"; }],
    ["stale-spec", (seed) => { seed.query.binding.specSha256 = "f".repeat(64); }],
    ["stale-packet", (seed) => { seed.query.binding.packetSha256 = "f".repeat(64); }],
    ["later", (seed) => { seed.query.asOf = "2026-12-04"; }],
    ["header-lost", (seed) => { seed.document.fields.find((row) => row.id === "fixture.case_forecast").source.locator = ""; }],
    ["bad-manifest", () => {}, "manifest.json"],
    ["bad-source-member", () => {}, "sources.json"],
    ["bad-receipt-member", () => {}, "receipts.json"],
  ];
  for (const [name, change, tamper] of variants) {
    const { files, pin, query, read } = fixture(change);
    if (tamper) files.set(tamper, Buffer.concat([files.get(tamper), Buffer.from(" ")]));
    const dir = join(scratch, name);
    mkdirSync(dir);
    for (const [member, bytes] of files) writeFileSync(join(dir, member), bytes);
    const pins = join(scratch, name + "-pins.json");
    writeFileSync(pins, JSON.stringify({ ...installedPins, research: pin }));
    await compare(query, read, pin, dir, pins, tamper ? "incompatible" : "partial");
  }
} finally {
  if (dirname(resolve(scratch)) === resolve(tmpdir()) && basename(scratch).startsWith("mw-research-parity-")) {
    rmSync(scratch, { recursive: true });
  }
}
console.log(`PASS ${cases} Web/Rust research projections; each of five sealed members identical in Web and desktop staging.`);

const workflowQuery = { caseId: "WF005", period: {
  id: "fixture-review", startsOn: "2026-12-01", endsOn: "2026-12-31", capacity: 1,
} };
const now = "2026-12-03T07:00:00.000Z";
let workflowCases = 0;
async function compareWorkflow(query, action = null) {
  const pane = await readResearch(reader(stagedWeb), installedPins.research,
    { ...releaseQuery, asOf: query.asOf ?? installedPins.researchAsOf, binding: null },
    releaseQuery.baseDigest, query.caseId);
  const records = emptyWorkflowRecords();
  const expected = action ? await runWorkflow(pane, installedPins.research, query, records, action, now)
    : (await projectWorkflow(pane, installedPins.research, query, records))?.view ?? null;
  const native = spawnSync(resolve(binary), [fixtureBase, appPins, "workflow-case",
    JSON.stringify({ query, records, action, now }), stagedDesktop], { encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });
  if (native.error) throw native.error;
  if (native.status !== 0) throw new Error("Native workflow parity command failed: " + native.stderr);
  deepStrictEqual(JSON.parse(native.stdout), expected, action?.action ?? "workflow read");
  workflowCases++;
  return expected;
}

const workflow = await compareWorkflow(workflowQuery);
await compareWorkflow({ ...workflowQuery, asOf: "2026-12-02" });
await compareWorkflow({ caseId: "OTHER" });
const { binding } = workflow.handoff;
const returnInput = {
  binding, reviewerId: "fixture-reviewer", reviewedOn: "2026-12-03",
  issues: workflow.handoff.issues.map(({ issueId }) => ({ issueId, disposition: "EVIDENCE_INCOMPLETE", openQuestionIds: [] })),
};
await compareWorkflow(workflowQuery, { action: "workflowReturn", payload: returnInput });
await compareWorkflow(workflowQuery, { action: "workflowReturn", payload: { ...returnInput, binding: workflow.sourceBinding } });
const [issue, anchor] = [...workflow.queue.active, ...workflow.queue.deferred].map(({ id, binding }) => ({ id, binding }));
await compareWorkflow(workflowQuery, { action: "workflowReorder", payload: { issue, anchor, placement: "after",
  actor: "fixture-reviewer", reason: "Fixture deadline review", expectedHistoryLength: 0 } });
await compareWorkflow(workflowQuery, { action: "workflowReferral", payload: { binding, taskIds: ["be-schedule"] } });
await compareWorkflow(workflowQuery, { action: "workflowMemo", payload: {
  binding, issuedOn: "2026-12-03", expectedVersion: null, decision: null,
  threshold: { en: "Review evidence", th: "ตรวจหลักฐาน" }, reopeningTrigger: { en: "New evidence", th: "มีหลักฐานใหม่" },
} });
const trace = workflow.traces.find((entry) => entry.id === "wf005.scenario.base.2027.net_price_thb");
const scenarios = ["base", "conservative", "delayed"].map((id) => ({ id, name: id }));
const assumptions = scenarios.flatMap(({ id }) => [2027, 2028, 2029, 2030, 2031].map((year) => ({
  scenarioId: id, year, quantityUnit: "tablet", currency: "THB", share: 0.25, shareBasis: "AVAILABLE_PERIOD",
  availableFraction: id === "delayed" && year === 2027 ? 0 : 1, marketPrice: 10, netPrice: 5, variableUnitCogs: 2,
  allocatedFixedCogs: 0, unitCostIncludesFixed: false, label: "assumption",
  source: { owner: trace.source.issuer, version: trace.source.edition, traceId: trace.id, availableOn: workflow.header.cutoff },
})));
const annual = await compareWorkflow(workflowQuery, { action: "workflowAnnual",
  payload: { binding, scenarios, assumptions, expectedMemoVersion: null } });
equal(annual.data.data.rows.length, 15);
console.log(`PASS ${workflowCases} Web/Rust workflow projections and actions.`);
