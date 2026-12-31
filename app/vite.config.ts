import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";

// Relative base: the same build runs from Cloudflare Pages, from a sub-path and inside Tauri.
export default defineConfig({
  base: "./",
  envDir: process.env.MW_SKIP_ENV_FILES === "1" ? false : undefined,
  // The desktop bundle reads its pack from the Tauri resource directory, so the web pack and the
  // Cloudflare headers file stay out of that build. The Tauri CLI sets TAURI_ENV_PLATFORM.
  publicDir: process.env.TAURI_ENV_PLATFORM ? false : (process.env.MW_STAGE_DIR ? `${process.env.MW_STAGE_DIR}/web` : "public"),
  plugins: [svelte()],
  build: { target: "es2022", sourcemap: false, outDir: process.env.MW_WEB_OUT_DIR ?? "dist", emptyOutDir: true },
  // Reading the full evidence pack takes a few seconds on a busy machine.
  test: { include: ["tests/**/*.test.ts"], testTimeout: 30_000 },
});
