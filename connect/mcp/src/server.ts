import { createServer as createHttpServer } from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createMcpHandler, METHOD_NOT_FOUND, ProtocolError, Server, type Tool } from "@modelcontextprotocol/server";
import { serveStdio, StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { MAX_REQUEST_BYTES, VERSION, tools, type ToolName } from "./contract.ts";
import { openPublic, readTool } from "./reader.ts";

const revisions = ["2026-07-28", "2025-11-25"];
const listed = (Object.keys(tools) as ToolName[]).map((name) => {
  const { description, inputSchema, outputSchema, annotations } = tools[name];
  return {
    name, description, annotations,
    inputSchema: inputSchema as unknown as Tool["inputSchema"],
    outputSchema: outputSchema as unknown as Tool["outputSchema"],
  };
});

type Catalog = Awaited<ReturnType<typeof openPublic>>;

function createServer(catalog: Catalog) {
  const server = new Server({ name: "market-window-public", version: VERSION }, {
    capabilities: { tools: {} }, supportedProtocolVersions: revisions,
  });
  const available = catalog.releases.map(({ release, pack }) => ({
    ...release, horizons: pack.metadata.horizons.map(({ months }) => months),
  }));
  server.setRequestHandler("tools/list", () => ({
    tools: listed, _meta: { "org.market-window/releases": available },
  }));
  server.setRequestHandler("tools/call", ({ params }) => {
    const { name } = params;
    if (!Object.hasOwn(tools, name)) throw new ProtocolError(METHOD_NOT_FOUND, "Unknown tool");
    return readTool(catalog, name as ToolName, params.arguments ?? {});
  });
  return server;
}

function reportError() {
  process.stderr.write("Market Window MCP protocol or transport error.\n");
}

export function startStdio(catalog: Catalog) {
  return serveStdio(() => createServer(catalog), {
    transport: new StdioServerTransport(process.stdin, process.stdout, { maxBufferSize: MAX_REQUEST_BYTES }),
    legacy: "serve",
    onerror: reportError,
  });
}

const HOST = "127.0.0.1";
const PORT = 5186;
const authority = HOST + ":" + PORT;
const origin = "http://" + authority;

export async function startHttp(catalog: Catalog) {
  const handler = createMcpHandler(() => createServer(catalog), {
    legacy: "stateless", maxRequestBodySize: MAX_REQUEST_BYTES,
    maxSubscriptions: 0, onerror: reportError,
  });
  const server = createHttpServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.headers.host !== authority || (req.headers.origin !== undefined && req.headers.origin !== origin)) {
      res.writeHead(403).end();
      return;
    }
    if (req.url !== "/mcp") {
      res.writeHead(404).end();
      return;
    }
    if (req.method !== "POST") {
      res.writeHead(405, { Allow: "POST" }).end();
      return;
    }

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(", ") : value);
    }
    try {
      // Node's Web Streams and fetch expose the same runtime objects under separate type declarations.
      const body = Readable.toWeb(req) as unknown as ReadableStream<Uint8Array>;
      const request = new Request(origin + "/mcp", { method: "POST", headers, body, duplex: "half" } as RequestInit);
      const response = await handler.fetch(request);
      // Headers such as Cache-Control belong to this loopback wrapper.
      for (const key of ["Content-Type", "MCP-Protocol-Version", "Allow"]) {
        const value = response.headers.get(key);
        if (value !== null) res.setHeader(key, value);
      }
      res.statusCode = response.status;
      if (response.body) await pipeline(Readable.from(response.body as unknown as AsyncIterable<Uint8Array>), res);
      else res.end();
    } catch {
      if (res.headersSent) res.destroy();
      else res.writeHead(400).end();
      reportError();
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(PORT, HOST, () => {
      server.off("error", reject);
      resolve();
    });
  });
  return server;
}
