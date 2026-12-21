import { defineConfig } from "@playwright/test";

// Dedicated preview port for the landing project; the app's suite uses 4173 and 4179.
const PORT = 4181;

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  outputDir: "test-results",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    headless: true,
    locale: "en-US",
    viewport: { width: 1366, height: 900 },
    // Local browser override: point at an installed Chromium/Chrome when the bundled
    // headless shell for this Playwright version is not present on the machine.
    launchOptions: process.env.MW_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.MW_CHROMIUM_EXECUTABLE }
      : {},
  },
  webServer: {
    command: `npm run build && npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 150_000,
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
