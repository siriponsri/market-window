import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";

// Relative base: the same build runs from Cloudflare Pages, from a sub-path and inside Tauri.
export default defineConfig({
  base: "./",
  // The desktop bundle reads its pack from the Tauri resource directory, so the web pack and the
  // Cloudflare headers file stay out of that build. The Tauri CLI sets TAURI_ENV_PLATFORM.
  publicDir: process.env.TAURI_ENV_PLATFORM ? false : "public",
  plugins: [svelte()],
  build: { target: "es2022", sourcemap: false },
  test: { include: ["tests/**/*.test.ts"] },
});
