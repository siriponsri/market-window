import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

const app = fileURLToPath(new URL("../../..", import.meta.url));
const baseURL = "http://127.0.0.1:5183";
if (!process.env.MW_STAGE_DIR || !process.env.MW_WEB_OUT_DIR || !process.env.MW_E2E_OUTPUT_DIR) {
  throw new Error("Set MW_STAGE_DIR, MW_WEB_OUT_DIR and MW_E2E_OUTPUT_DIR to lane C scratch directories.");
}

export default defineConfig({
  testDir: ".",
  testMatch: "lane.spec.ts",
  timeout: 30_000,
  workers: 1,
  reporter: "list",
  outputDir: process.env.MW_E2E_OUTPUT_DIR,
  use: { baseURL, headless: true, browserName: "chromium", locale: "en-US" },
  webServer: {
    cwd: app,
    command: "npm run build && npx vite preview --host 127.0.0.1 --port 5183 --strictPort",
    url: baseURL,
    timeout: 120_000,
    reuseExistingServer: false,
  },
});
