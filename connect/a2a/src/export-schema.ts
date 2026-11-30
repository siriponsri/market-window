import { writeFile } from "node:fs/promises";
import { schemaDocument } from "./contract.ts";

await writeFile(new URL("../contract-v0.1.schema.json", import.meta.url),
  JSON.stringify(schemaDocument(), null, 2) + "\n");
