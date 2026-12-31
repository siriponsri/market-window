// Minimal MCP client smoke test over stdio, built on the SDK already in the lock file.
// Usage: node smoke-client.mjs <staged-web-root>
// Prints one line per step: tools/list, search_drugs, get_dossier, get_evidence (scientific).
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Protocol, parseJSONRPCMessage, serializeMessage, ProtocolError } from "@modelcontextprotocol/server";

const stage = process.argv[2];
if (!stage) {
  console.error("Usage: node smoke-client.mjs <staged-web-root>");
  process.exit(2);
}
const cli = fileURLToPath(new URL("./src/cli.ts", import.meta.url));
const child = spawn(process.execPath, [cli, "stdio", stage], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
let stderr = "";
child.stderr.setEncoding("utf8").on("data", (part) => { stderr += part; });

/** One framed JSON-RPC line in, one line out, through the SDK Protocol class. */
/** The base Protocol expects a role class to declare which requests it may answer. */
class SmokeClient extends Protocol {
  assertRequestHandlerCapability() {}
}
const client = new SmokeClient({ onerror: (error) => { throw error; } });
const pending = [];
await client.connect({
  async start() {},
  async send(message) {
    pending.push(serializeMessage(message).toString().replace(/\n$/, ""));
  },
  onmessage: null, onerror: null, onclose: null,
});
const childOut = [];
child.stdout.setEncoding("utf8").on("data", (part) => {
  for (const line of part.split(/\r?\n/).filter(Boolean)) {
    try {
      client.transport.onmessage(parseJSONRPCMessage(JSON.parse(line)), {});
    } catch (error) {
      console.error("Could not parse server line:", line.slice(0, 200), error);
    }
  }
});
// The Protocol instance only emits through its transport; pump our queued frames to the child.
const pump = setInterval(() => {
  while (pending.length) child.stdin.write(pending.shift() + "\n");
}, 5);
const request = async (method, params) => {
  const result = await client.request({ method, params }, { timeout: 20000 });
  return result;
};
const line = (label, value) => console.log(label + ": " + value);

try {
  const initialized = await request("initialize", {
    protocolVersion: "2025-11-25", capabilities: {},
    clientInfo: { name: "market-window-smoke", version: "0.1.0" },
  });
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  line("initialize", initialized.serverInfo.name + " " + initialized.serverInfo.version);

  const tools = await request("tools/list", {});
  line("tools/list", tools.tools.map(({ name }) => name).join(", "));

  const releases = tools._meta["org.market-window/releases"];
  const release = releases.find(({ kind }) => kind === "track_a") ?? releases[0];
  const base = { release_id: release.release_id, manifest_sha256: release.manifest_sha256, horizon_months: 24 };

  const search = await request("tools/call", { name: "search_drugs", arguments: { ...base, query: "semaglutide" } });
  const hits = search.structuredContent.data.rows;
  const drug = hits.find((row) => row.drug_id === "U:53AXN4NNHX") ?? hits[0];
  line("search_drugs", drug ? `${drug.drug_id} (${drug.display_name}) total=${search.structuredContent.data.total}` : "no hits");

  const dossier = await request("tools/call", { name: "get_dossier", arguments: { ...base, drug_id: drug.drug_id } });
  const view = dossier.structuredContent.data;
  line("get_dossier", view ? `${view.kind} window=${view.window.cutoff} citations=${view.citations.length}` : dossier.structuredContent.error);

  const evidence = await request("tools/call", {
    name: "get_evidence", arguments: { ...base, drug_id: drug.drug_id, module: "scientific", limit: 5 },
  });
  const data = evidence.structuredContent.data;
  line("get_evidence", data.state === "not_available" ? data.reason
    : `${data.status} rows=${data.page.rows.length}/${data.page.total} tasks=${data.open_tasks.length} edition=${data.edition.id}`);
} finally {
  clearInterval(pump);
  child.stdin.end();
  await new Promise((resolve) => child.once("close", resolve));
  if (stderr) process.stderr.write(stderr);
}
process.on("unhandledRejection", (error) => {
  console.error(error instanceof ProtocolError ? error.message : error);
  child.kill();
  process.exit(1);
});
