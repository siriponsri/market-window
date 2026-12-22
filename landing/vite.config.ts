import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { manualHtml } from "./src/manual/render.ts";

// Relative base keeps assets working when the folder is served under any origin root.
export default defineConfig({
  base: "./",
  plugins: [svelte(), {
    name: "market-window-manual",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        return html.includes("<!-- manual-content -->")
          ? html.replace("<!-- manual-content -->", manualHtml())
          : html;
      },
    },
  }],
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
        manual: fileURLToPath(new URL("./manual/index.html", import.meta.url)),
      },
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
