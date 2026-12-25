import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile, appendFile, readdir, cp, mkdtemp } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { registerHooks } from "node:module";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import pins from "../../../app/pins.json" with { type: "json" };
import { openPack, displayName } from "../../../app/src/lib/packReader.ts";
import { FTO_NOTICE, M3_LABEL } from "../src/contract.ts";
import { openPublic, readTool } from "../src/reader.ts";
import { startHttp } from "../src/server.ts";
import { repo, sentinels, stagePack } from "./stage.mjs";

// Vite handles this existing app JSON import. The parity test leaves the app files untouched.
const hooks = registerHooks({
  load(url, context, next) {
    if (url.endsWith("/app/pins.json")) {
      return { format: "json", source: readFileSync(new URL(url)), shortCircuit: true };
    }
    return next(url, context);
  },
});
const { webBackend } = await import("../../../app/src/lib/backend.ts");
hooks.deregister();

const legacy = "2025-11-25";
const addr = "http://127.0.0.1:5186/mcp";
const baseArgs = { release_id: "fictional-replay", manifest_sha256: pins.packs["replay-v1"], horizon_months: 24 };
const replayArgs = {
  release_id: "replay-20140101", manifest_sha256: pins.packs["historical-replay-v1"], horizon_months: 24,
};
const drug = "FICTIONAL SAMPLE 1";
const moxi = "U:U188XYD42P";
const expectedNames = ["search_drugs", "get_queue", "get_dossier", "get_sources", "get_fto_checklist", "get_method_card", "get_evidence"];
const init = { protocolVersion: legacy, capabilities: {}, clientInfo: { name: "fixture-wire", version: "0.1.0" } };
const packet = (id, method, params) => ({ jsonrpc: "2.0", id, method, params });

function decoded(result) {
  assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent);
  assert.match(result.structuredContent.release.manifest_sha256, /^[a-f0-9]{64}$/);
  assert.ok(result.structuredContent.release.release_id);
  assert.equal(Boolean(result.isError), result.structuredContent.error !== null);
  return result.structuredContent;
}

function assertPrivate(value) {
  const bytes = JSON.stringify(value);
  for (const secret of Object.values(sentinels)) assert.ok(!bytes.includes(secret));
}

const reader = (root, ...folders) => (member) => readFile(join(root, ...folders, member));
let fixture;
const stagedFixture = () => fixture ??= stagePack();

async function assertAppParity(stage, calls, cases) {
  const appRead = reader(stage, "pack");
  const web = webBackend(appRead, reader(stage, "replay", "default"), () => {
    throw new Error("Unexpected web reveal call");
  });
  const pack = await openPack(appRead, Object.values(pins.packs));
  const summary = await web.summary();
  const selected = { release_id: summary.release_id, manifest_sha256: summary.manifest_sha256 };
  for (const [query, id] of cases) {
    const search = await calls("search_drugs", { ...selected, horizon_months: 24, query });
    const hits = await web.search(query);
    assert.deepEqual(search.data, { rows: hits.hits.slice(0, 10), total: hits.total, next_offset: hits.hits.length > 10 ? 10 : null });
    assert.ok(search.data.rows.some(({ drug_id }) => drug_id === id));

    const expected = await web.dossier(id);
    for (const months of [12, 24]) {
      const args = { ...selected, horizon_months: months, drug_id: id };
      const read = await calls("get_dossier", args);
      const view = read.data;
      assert.ok(view, read.error);
      assert.deepEqual(view.drug, expected.drug);
      assert.deepEqual(view.release, expected.release);
      assert.equal(read.release.cutoff, expected.window.cutoff);
      const target = expected.horizons.find((h) => h.months === months);
      const { selection_weight, ...scores } = view.horizons[0].m3;
      assert.deepEqual({ ...view.horizons[0], m3: { ...scores, inclusion_probability: selection_weight } }, target);
      assert.equal(view.m3_label, M3_LABEL);
      assert.deepEqual(view.window, { cutoff: expected.window.cutoff, last_supported: target.ends_on,
        horizons: expected.window.horizons.filter((horizon) => horizon.months === months) });
      const citations = expected.citations.filter(({ n }) =>
        n !== expected.horizons.find((h) => h.months !== months).cite);
      assert.deepEqual(view.citations, citations);
      const page = await calls("get_sources", args);
      assert.deepEqual(page.data, { rows: citations, total: citations.length, next_offset: null });
      const exact = await calls("get_sources", { ...args, citation_number: target.cite });
      assert.deepEqual(exact.data.rows, citations.filter(({ n }) => n === target.cite));
      const fto = await calls("get_fto_checklist", args);
      assert.equal(fto.data.page.rows[0].status, "verification_required");
      assert.deepEqual(fto.data.page.rows[0].citations, [expected.citations[1]]);
      assert.deepEqual(fto.data.page.rows[1].citations, []);
    }
  }
  for (const [index, horizon] of summary.horizons.entries()) {
    const args = { ...selected, horizon_months: horizon.months };
    const queue = pack.queues[index];
    const webQueue = queue.slots.map(({ drug_id, rank, inclusion_probability }) => ({
      drug_id, rank, selection_weight: inclusion_probability,
      display_name: displayName(pack, pack.identities[pack.index.get(drug_id)]),
    }));
    const collected = [];
    let offset = 0;
    do {
      const result = await calls("get_queue", { ...args, limit: 25, offset });
      const { page, capacity } = result.data;
      assert.equal(capacity, queue.capacity);
      assert.equal(page.total, webQueue.length);
      assert.ok(page.rows.length <= 25);
      assert.ok(page.next_offset === null || page.next_offset === offset + 25);
      collected.push(...page.rows);
      offset = page.next_offset;
    } while (offset !== null);
    assert.deepEqual(collected, webQueue);
    const method = await calls("get_method_card", args);
    assert.deepEqual(method.data.horizon, horizon);
    assert.equal(method.data.endpoint, summary.endpoint);
    assert.equal(method.data.roster_size, summary.roster_size);
    assert.equal(method.data.capacity, queue.capacity);
    assert.equal(method.data.evaluation_status, summary.kind === "track_a" ? "prospective_pending" : "synthetic_fixture");
    assert.deepEqual(method.data.freeze, pack.metadata.freeze);
    assert.deepEqual(method.data.m3_source, pack.metadata.sources.find(({ source_id }) => source_id === "m3"));
  }
  return web;
}

test("fictional pack parity across five drugs and both app horizons", async () => {
  const stage = await stagedFixture();
  const catalog = await openPublic(stage);
  const call = async (name, args) => decoded(await readTool(catalog, name, args));
  await assertAppParity(stage, call, [1, 2, 3, 4, 5].map((n) => {
    const term = "FICTIONAL SAMPLE " + n;
    return [term, term];
  }));
  assert.deepEqual((await call("search_drugs", { ...baseArgs, query: "fictional", limit: 2 })).data.rows,
    (await call("search_drugs", { ...baseArgs, query: "fictional", limit: 2 })).data.rows);
  const full = (await call("search_drugs", { ...baseArgs, query: "fictional" })).data;
  const first = (await call("search_drugs", { ...baseArgs, query: "fictional", limit: 2 })).data;
  const second = (await call("search_drugs", { ...baseArgs, query: "fictional", offset: first.next_offset })).data;
  assert.deepEqual([...first.rows, ...second.rows], full.rows);
});

test("named Track A pack parity with fixed ingredients", { skip: !process.env.MW_G5_NAMED_PACK }, async () => {
  const stage = await stagePack("track-a");
  const catalog = await openPublic(stage);
  assert.equal(catalog.base.release.manifest_sha256, pins.packs["track-a-v1-names"]);
  const call = async (name, args) => decoded(await readTool(catalog, name, args));
  await assertAppParity(stage, call, [
    ["Ozempic", "U:53AXN4NNHX"], ["Xalkori", "U:53AH36668S"], ["RUXOLITINIB", "U:82S8X8XX8H"],
  ]);
});

const realScratch = fileURLToPath(new URL("../../../../_scratch/g5/", import.meta.url));
const realStage = () => {
  assert.ok(process.env.MW_G5_REAL_STAGE, "Set MW_G5_REAL_STAGE to the staged real web root");
  return process.env.MW_G5_REAL_STAGE;
};

test("real pack prepared evidence matches the app readers", { skip: !process.env.MW_G5_REAL_STAGE }, async () => {
  const stage = realStage();
  const catalog = await openPublic(stage);
  assert.equal(catalog.base.release.manifest_sha256, pins.packs["track-a-v1-names"]);
  const selected = { release_id: "track-a-20261127", manifest_sha256: pins.packs["track-a-v1-names"], horizon_months: 24 };
  const semaglutide = "U:53AXN4NNHX";
  const appRead = reader(stage, "pack");
  const web = webBackend(appRead, reader(stage, "replay", "default"));
  const pack = await openPack(appRead, Object.values(pins.packs));
  const edition = { id: pack.metadata.release_id, baseDigest: pack.manifestSha256, asOf: pack.metadata.cutoff };
  const readG3 = (member) => readFile(join(stage, "g3", pins.g3, member));
  const query = (module) => ({
    module, drugId: semaglutide, territory: module === "market" ? "ALL" : "TH",
    release: edition.id, cutoff: edition.asOf, horizon: 24,
  });
  for (const module of ["market", "competitor", "scientific", "regulatory", "patent", "fto"]) {
    const read = decoded(await readTool(catalog, "get_evidence", { ...selected, drug_id: semaglutide, module }));
    const view = read;
    assert.ok(!read.error, module);
    assert.equal(Boolean(read.isError), false);
    const data = view.data;
    // The connector never serves a synthetic sample row from a real release.
    assert.ok(data.page.rows.every((row) => row.synthetic === false), module);
    assert.ok(data.page.rows.every((row) => row.sources.every((source) => !source.synthetic)), module);
    if (module === "market" || module === "scientific") {
      const adapter = module === "market"
        ? (await import("../../../app/src/lib/g3/b/index.ts")).adapter
        : (await import("../../../app/src/lib/g3/c/index.ts")).adapter;
      const { openSidecar } = await import("../../../app/src/lib/g3/a/registry.ts");
      const laneContext = await openSidecar(readG3, pins.g3, module === "market" ? "b" : "c", edition);
      assert.ok(laneContext, "sidecar must open for " + module);
      const expected = adapter.readModule({ ...query(module), cutoff: laneContext.edition.asOf }, laneContext);
      if (expected.status !== "unavailable") assert.equal(data.status, expected.status, module);
      assert.equal(data.page.total, expected.rows.length, module);
      const collected = [];
      let offset = 0;
      do {
        const page = decoded(await readTool(catalog, "get_evidence", { ...selected, drug_id: semaglutide, module, limit: 5, offset }));
        const rows = page.data.page.rows;
        assert.ok(rows.length <= 5, module);
        collected.push(...rows);
        offset = rows.length ? page.data.page.next_offset : null;
      } while (offset !== null);
      assert.equal(collected.length, data.page.total, module);
      assert.deepEqual(collected.map((row) => row.id), expected.rows.map((row) => String(row.id)), module);
      for (const row of collected) {
        assert.ok(row.id.length > 0 && row.kind.length > 0, module);
        for (const source of row.sources) {
          assert.match(source.source_id, /./);
          assert.match(source.edition, /./);
          assert.match(source.sha256, /^[a-f0-9]{64}$/);
          assert.match(source.locator, /./);
        }
      }
      if (expected.rows.length) {
        const sample = collected.find((row) => row.id === String(expected.rows[0].id));
        assert.ok(sample, "first app row appears on a page: " + module);
        const expectedFields = Object.fromEntries(Object.entries(expected.rows[0])
          .filter(([key]) => !["id", "kind", "drugId", "sourceIds", "sourceRefs", "synthetic"].includes(key)));
        assert.deepEqual(sample.fields, expectedFields, module);
      }
      assert.deepEqual(data.edition, { id: expected.edition.id, as_of: expected.edition.asOf,
        base_digest: expected.edition.baseDigest, sidecar_digest: expected.edition.sidecarDigest }, module);
      assert.ok(data.open_tasks.every((task) =>
        expected.openTasks.some((open) => open.id === task.id && open.label === task.label)), module);
      assert.equal(view.disclaimer, undefined, module);
    }
  }
  const fto = decoded(await readTool(catalog, "get_evidence", { ...selected, drug_id: semaglutide, module: "fto" }));
  assert.equal(fto.disclaimer, FTO_NOTICE);
  const patent = decoded(await readTool(catalog, "get_evidence", { ...selected, drug_id: semaglutide, module: "patent" }));
  assert.equal(patent.disclaimer, FTO_NOTICE);
  assert.ok(fto.data.page.total > 0, "semaglutide has FTO rows");
  const unknown = decoded(await readTool(catalog, "get_evidence", { ...selected, drug_id: "U:NOFAKEID000", module: "scientific" }));
  assert.equal(unknown.data.state, "not_available");
  assert.equal(unknown.data.reason, "no_rows");
  assert.match(unknown.data.message, /proves nothing/);
});

test("tampered g3 bytes fail before opening the connector", { skip: !process.env.MW_G5_REAL_STAGE }, async () => {
  const stage = realStage();
  const fs = await import("node:fs/promises");
  const root = await fs.mkdtemp(join(realScratch, "tampered-"));
  const tampered = join(root, "web");
  await fs.cp(stage, tampered, { recursive: true });
  for (const member of ["manifest.json", ...["medicaid", "england", "approvals"].map(name => join("b", `${name}.json`))]) {
    const tree = join(root, "web-" + member.replaceAll("\\", "-").replaceAll("/", "-").replace(".json", ""));
    await fs.cp(stage, tree, { recursive: true });
    await appendFile(join(tree, "g3", pins.g3, member), "x");
    await assert.rejects(openPublic(tree));
  }
});

test("all historical defaults and negative requests preserve the blind view", async () => {
  const stage = await stagedFixture();
  const catalog = await openPublic(stage);
  const web = webBackend(reader(stage, "pack"), reader(stage, "replay", "default"));
  const call = async (name, args) => decoded(await readTool(catalog, name, args));
  const results = [];
  const fixture = await web.replayCases();
  const secretValues = new Set(Object.values(pins.reveals));
  // Use the separately staged, released reveal payloads as the negative-test oracle only.
  for (const name of await readdir(join(stage, "replay", "reveals"))) {
    const item = JSON.parse(await readFile(join(stage, "replay", "reveals", name), "utf8"));
    if (item.first_final_anda_date) secretValues.add(item.first_final_anda_date);
    for (const { source, evidence } of item.sources) {
      secretValues.add(source.source_id);
      secretValues.add(source.sha256);
      secretValues.add(source.canonical_url);
      secretValues.add(evidence.claim_id);
      secretValues.add(evidence.locator);
    }
  }
  for (const entry of fixture.cases) {
    const args = { ...replayArgs, drug_id: entry.drug_id };
    const expected = await web.replayCase(entry.drug_id);
    const dossier = await call("get_dossier", args);
    const search = await call("search_drugs", { ...replayArgs, query: entry.display_name });
    const sources = await call("get_sources", args);
    const fto = await call("get_fto_checklist", args);
    const queue = await call("get_queue", replayArgs);
    const method = await call("get_method_card", replayArgs);
    assert.deepEqual(dossier.data, { kind: "replay", ...expected });
    assert.deepEqual(search.data.rows, [entry]);
    assert.deepEqual(sources.data.rows, expected.citations);
    assert.equal(sources.data.total, 2);
    assert.deepEqual(fto.data.page.rows.flatMap(({ citations }) => citations), expected.citations);
    assert.equal(fto.disclaimer, FTO_NOTICE);
    for (const absent of [queue, method]) assert.deepEqual(absent.data, { state: "not_available", reason: "replay_default" });
    results.push(dossier, search, sources, fto, queue, method);
  }
  const hidden = await call("get_sources", { ...replayArgs, drug_id: moxi, citation_number: 3 });
  assert.equal(hidden.error, "UNKNOWN_CITATION");
  results.push(hidden);
  const forged = await call("get_dossier", { ...replayArgs, drug_id: moxi, reveal: true });
  assert.equal(forged.error, "INVALID_ARGUMENTS");
  results.push(forged);
  const laterSearch = await call("search_drugs", { ...replayArgs, query: "fda-approval-letter" });
  assert.deepEqual(laterSearch.data.rows, []);
  results.push(laterSearch);
  const bytes = JSON.stringify(results);
  for (const secret of secretValues) assert.ok(!bytes.includes(secret), "A later evidence value appeared");
  assert.doesNotMatch(bytes, /"(?:classification|outcome_status|outcome_count|first_final_anda_date|development_rank|development_queue_size|window_end|retrieved_on|reveal)"\s*:/);
  assert.doesNotMatch(bytes, /"(?:miss|catch|false_alarm)"/);
});

test("closed arguments, exact release pins and supported horizons", async () => {
  const catalog = await openPublic(await stagedFixture());
  const read = async (name, args) => decoded(await readTool(catalog, name, args));
  for (const args of [{ ...baseArgs, release_id: "unknown" }, { ...baseArgs, manifest_sha256: "0".repeat(64) }]) {
    assert.equal((await read("get_queue", args)).error, "RELEASE_MISMATCH");
  }
  // A model that knows no release id reads the current release, and the reply names it.
  assert.deepEqual(await read("get_queue", { horizon_months: 24 }), await read("get_queue", baseArgs));
  assert.equal((await read("get_method_card", { release_id: replayArgs.release_id, horizon_months: 24 })).release.release_id,
    replayArgs.release_id);
  assert.equal((await read("get_queue", { manifest_sha256: replayArgs.manifest_sha256, horizon_months: 24 })).error,
    "RELEASE_MISMATCH");
  assert.equal((await read("get_queue", { ...baseArgs, horizon_months: 36 })).error, "UNSUPPORTED_HORIZON");
  assert.equal((await read("get_method_card", { ...replayArgs, horizon_months: 12 })).error, "UNSUPPORTED_HORIZON");
  assert.equal((await read("get_queue", { ...baseArgs, limit: 26 })).error, "INVALID_ARGUMENTS");
  assert.equal((await read("get_queue", { ...baseArgs, offset: -1 })).error, "INVALID_ARGUMENTS");
  assert.equal((await read("get_dossier", { ...baseArgs, drug_id: "../../local-data/private.json" })).error, "UNKNOWN_DRUG");
  assert.equal((await read("get_sources", { ...baseArgs, horizon_months: 12, drug_id: drug, citation_number: 4 })).error, "UNKNOWN_CITATION");
  const fto = await read("get_fto_checklist", { ...baseArgs, drug_id: "unknown" });
  assert.equal(fto.error, "UNKNOWN_DRUG");
  assert.equal(fto.disclaimer, FTO_NOTICE);
  assert.equal((await read("get_evidence", { ...baseArgs, drug_id: drug, module: "stocks" })).error, "INVALID_ARGUMENTS");
  const absent = await read("get_evidence", { ...baseArgs, drug_id: drug, module: "scientific" });
  assert.deepEqual(absent.data, { module: "scientific", drug_id: drug, state: "not_available",
    reason: "sidecar_missing", message: absent.data.message });
  assert.match(absent.data.message, /proves nothing/);
  assert.equal(absent.disclaimer, undefined);
  const ftoEvidence = await read("get_evidence", { ...baseArgs, drug_id: drug, module: "fto" });
  assert.equal(ftoEvidence.data.state, "not_available");
  assert.equal(ftoEvidence.disclaimer, FTO_NOTICE);
});

test("bad pack bytes and unexpected members fail before opening the connector", async () => {
  const stage = await stagePack();
  await appendFile(join(stage, "pack", "queue-24.json"), "x");
  await assert.rejects(openPublic(stage));
  const extra = await stagePack();
  await appendFile(join(extra, "replay", "default", sentinels.filename), sentinels.notes);
  await assert.rejects(openPublic(extra), /Unexpected pack member/);
  const unpinned = await stagePack();
  await appendFile(join(unpinned, "pack", "names.json"), sentinels.notes);
  await assert.rejects(openPublic(unpinned), /Unpinned pack member/);
});

test("stdio and loopback Streamable HTTP have identical tools, results and safe failures", { timeout: 60000 }, async (t) => {
  const stage = await stagedFixture();
  const http = await startHttp(await openPublic(stage));
  t.after(() => {
    http.closeAllConnections();
    return new Promise((resolve) => http.close(resolve));
  });
  assert.equal(http.address().address, "127.0.0.1");
  assert.equal(http.address().port, 5186);
  const child = spawn(process.execPath, [join(repo, "connect/mcp/src/cli.ts"), "stdio", stage], {
    windowsHide: true, stdio: ["pipe", "pipe", "pipe"],
  });
  const childClosed = once(child, "close");
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity })[Symbol.asyncIterator]();
  let stderr = "";
  child.stderr.setEncoding("utf8").on("data", (part) => { stderr += part; });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await childClosed;
  });
  const rpc = (value) => child.stdin.write(JSON.stringify(value) + "\n");
  async function stdio(value) {
    rpc(value);
    const line = await lines.next();
    assert.ok(!line.done, stderr);
    return JSON.parse(line.value);
  }
  const post = (value, headers = {}) => fetch(addr, {
    method: "POST", body: JSON.stringify(value),
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...headers },
  });
  async function httpResponse(value, headers = {}) {
    const response = await post(value, headers);
    assert.equal(response.status, 200);
    const raw = await response.text();
    if (response.headers.get("content-type")?.includes("text/event-stream")) {
      return JSON.parse(raw.split(/\r?\n/u).find((line) => line.startsWith("data:")).slice(5));
    }
    return JSON.parse(raw);
  }
  const initializer = packet(1, "initialize", init);
  const initialized = await stdio(initializer);
  assert.equal(initialized.result.protocolVersion, legacy);
  const httpInit = await httpResponse(initializer);
  assert.deepEqual(httpInit, initialized);
  const notification = { jsonrpc: "2.0", method: "notifications/initialized" };
  rpc(notification);
  const legacyHeaders = { "MCP-Protocol-Version": legacy };
  const notified = await post(notification, legacyHeaders);
  assert.equal(notified.status, 202);
  await notified.text();

  const listing = packet(2, "tools/list");
  const definitions = await stdio(listing);
  assert.deepEqual(await httpResponse(listing, legacyHeaders), definitions);
  assert.deepEqual(definitions.result.tools.map(({ name }) => name), expectedNames);
  assert.ok(definitions.result.tools.every(({ inputSchema, outputSchema }) =>
    inputSchema.additionalProperties === false && outputSchema.additionalProperties === false));
  assert.deepEqual(definitions.result._meta["org.market-window/releases"].map(({ release_id }) => release_id),
    [baseArgs.release_id, replayArgs.release_id]);

  let id = 2;
  async function both(name, args) {
    const request = packet(++id, "tools/call", { name, arguments: args });
    const result = await stdio(request);
    assert.deepEqual(await httpResponse(request, legacyHeaders), result);
    assertPrivate(result);
    return decoded(result.result);
  }

  for (const selection of [baseArgs, replayArgs]) {
    const drugId = selection === baseArgs ? drug : moxi;
    await both("search_drugs", { ...selection, query: drugId });
    await both("get_queue", selection);
    const record = await both("get_dossier", { ...selection, drug_id: drugId });
    const source = await both("get_sources", { ...selection, drug_id: drugId, citation_number: 1 });
    assert.deepEqual(source.data.rows, [record.data.citations[0]]);
    await both("get_fto_checklist", { ...selection, drug_id: drugId });
    await both("get_method_card", selection);
  }
  for (const secret of Object.values(sentinels)) {
    assert.equal((await both("search_drugs", { ...baseArgs, query: secret })).data.total, 0);
  }
  assert.equal((await both("get_dossier", { ...baseArgs, drug_id: drug, ...sentinels })).error, "INVALID_ARGUMENTS");
  assert.equal((await both("get_sources", { ...replayArgs, drug_id: moxi, citation_number: 3 })).error, "UNKNOWN_CITATION");
  const wireEvidence = await both("get_evidence", { ...baseArgs, drug_id: drug, module: "scientific" });
  assert.equal(wireEvidence.data.state, "not_available");

  const modern = "2026-07-28";
  const modernMeta = {
    "io.modelcontextprotocol/protocolVersion": modern,
    "io.modelcontextprotocol/clientInfo": init.clientInfo,
    "io.modelcontextprotocol/clientCapabilities": {},
  };
  async function modernRequest(method, params = {}) {
    return httpResponse(packet(++id, method, { ...params, _meta: modernMeta }), {
      "MCP-Protocol-Version": modern, "Mcp-Method": method,
      ...(params.name ? { "Mcp-Name": params.name } : {}),
    });
  }
  const discovery = await modernRequest("server/discover");
  assert.ok(discovery.result.supportedVersions.includes(modern));
  assert.deepEqual((await modernRequest("tools/list")).result.tools, definitions.result.tools);
  const modernCall = await modernRequest("tools/call", { name: "get_dossier", arguments: { ...replayArgs, drug_id: moxi } });
  assert.deepEqual(decoded(modernCall.result), await both("get_dossier", { ...replayArgs, drug_id: moxi }));
  const mismatch = await post(packet(++id, "tools/list", { _meta: modernMeta }), {
    "MCP-Protocol-Version": modern, "Mcp-Method": "tools/call",
  });
  assert.equal(mismatch.status, 400);
  await mismatch.text();

  const refused = await post(listing, { Origin: "https://untrusted.invalid" });
  assert.equal(refused.status, 403);
  await refused.text();
  assert.equal((await fetch(addr)).status, 405);
  assert.equal((await fetch(addr.replace("/mcp", "/replay/reveals"))).status, 404);
  const oversized = await post(packet(++id, "tools/list", { junk: "*".repeat(20_000) }));
  assert.equal(oversized.status, 413);
  await oversized.text();
  assert.equal(stderr, "");
  child.stdin.end();
  assert.deepEqual(await childClosed, [0, null]);
});
