import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";

// Single public page: dist/index.html at the origin root, with the landing at /.
// The dormant page source is deliberately not a build input.
// Relative base keeps assets working when the folder is served under any origin root.
export default defineConfig({
  base: "./",
  plugins: [svelte()],
  publicDir: "public",
  server: { port: 4180, strictPort: true },
  preview: { port: 4181, strictPort: true },
  build: {
    target: "es2022",
    outDir: "dist",
    emptyOutDir: true,
    assetsInlineLimit: 0,
    sourcemap: false,
    rollupOptions: {
      input: {
        landing: fileURLToPath(new URL("./index.html", import.meta.url)),
      },
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
