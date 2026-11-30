import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";
import baseline from "../../../playwright.config.ts";

export default defineConfig({
  ...baseline,
  testDir: "../..",
  use: { ...baseline.use, baseURL: "http://127.0.0.1:5181" },
  webServer: {
    cwd: fileURLToPath(new URL("../../../", import.meta.url)),
    command: process.env.MW_G3A_E2E_DEV === "1"
      ? "node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5181 --strictPort"
      : "npm run build && node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5181 --strictPort",
    env: { MW_WEB_OUT_DIR: process.env.MW_WEB_OUT_DIR ?? "dist" },
    url: "http://127.0.0.1:5181",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
