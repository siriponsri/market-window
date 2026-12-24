export default {
  envDir: false,
  resolve: { alias: { vitest: new URL("../../app/node_modules/vitest/dist/index.js", import.meta.url).pathname } },
  test: { include: ["documents/export/preflight.test.ts"] },
};
