import { openPublic } from "./reader.ts";
import { startHttp, startStdio } from "./server.ts";

const [transport, stage, ...extra] = process.argv.slice(2);
if (!stage || extra.length || (transport !== "stdio" && transport !== "http")) {
  process.stderr.write("Usage: node src/cli.ts <stdio|http> <staged-web-root>\n");
  process.exitCode = 2;
} else {
  try {
    const catalog = await openPublic(stage);
    if (transport === "stdio") {
      startStdio(catalog);
    } else {
      await startHttp(catalog);
      process.stderr.write("Market Window MCP listening at http://127.0.0.1:5186/mcp\n");
    }
  } catch {
    process.stderr.write("Market Window MCP could not verify packs or start the selected transport.\n");
    process.exitCode = 1;
  }
}
