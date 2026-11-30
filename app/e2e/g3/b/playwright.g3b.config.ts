import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

const app = fileURLToPath(new URL("../../..", import.meta.url));
const scratch = fileURLToPath(new URL("../../../../../_scratch/g3b/", import.meta.url));
const port = 5182;
const url = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: ".",
  testMatch: "modules.spec.ts",
  outputDir: process.env.MW_E2E_OUTPUT_DIR ?? `${scratch}browser-results`,
  timeout: 30_000,
  workers: 1,
  use: { baseURL: url, headless: true, browserName: "chromium", locale: "en-US" },
  webServer: {
    command: `npm run build && npx vite preview --host 127.0.0.1 --port ${port} --strictPort`,
    cwd: app,
    env: {
      MW_STAGE_DIR: process.env.MW_STAGE_DIR ?? `${scratch}stage`,
      MW_WEB_OUT_DIR: process.env.MW_WEB_OUT_DIR ?? `${scratch}web-dist`,
    },
    url,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
