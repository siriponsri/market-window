import { defineConfig } from "@playwright/test";

// Headless Chromium against the production web build. The preview server is started and stopped here.
const PORT = Number(process.env.MW_E2E_PORT ?? 4179);

export default defineConfig({
  testDir: "./e2e",
  testIgnore: process.env.MW_E2E_BASE_ONLY === "1" ? "**/replay.spec.ts" : undefined,
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  outputDir: process.env.MW_E2E_OUTPUT_DIR ?? "test-results",
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, headless: true, locale: "en-US" },
  webServer: {
    command: `npm run build && npm exec --offline -- vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    env: {
      MW_SKIP_ENV_FILES: "1",
      MW_WEB_OUT_DIR: process.env.MW_WEB_OUT_DIR ?? "dist",
      // Fixed fake Worker origin so browser builds always call mockable /api routes; never a real host.
      VITE_MW_API_BASE: "https://api.example.test",
    },
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
