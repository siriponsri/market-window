import { defineConfig } from "@playwright/test";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import base from "../../playwright.config.ts";

const app = fileURLToPath(new URL("../../", import.meta.url));
const stage = fileURLToPath(new URL("../../test-results/mw-rp-stage", import.meta.url));
const out = process.env.MW_WEB_OUT_DIR ?? fileURLToPath(new URL("../../test-results/mw-rp-build", import.meta.url));
const port = Number(process.env.MW_RP_TEST_PORT ?? 4297);
const url = `http://127.0.0.1:${port}`;

export default defineConfig({
  ...base,
  testDir: fileURLToPath(new URL("../", import.meta.url)),
  outputDir: resolve(app, process.env.MW_E2E_OUTPUT_DIR ?? "test-results/MW-RP-TEST/artifacts"),
  use: { ...base.use, baseURL: url },
  webServer: {
    command: `node scripts/stage-pack.mjs fixture web && npm run build && npx --no-install vite preview --host 127.0.0.1 --port ${port} --strictPort`,
    cwd: app,
    env: { MW_STAGE_DIR: stage, MW_WEB_OUT_DIR: out, npm_config_offline: "true" },
    url,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
