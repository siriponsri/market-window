// Assemble a new static release without modifying either project's dist directory.
import { mkdtemp, mkdir, readFile, writeFile, rm, readdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve, join } from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const root = fileURLToPath(new URL("../../", import.meta.url));
const parent = join(root, "local-data", "public-site");
await mkdir(parent, { recursive: true });
const output = await mkdtemp(join(parent, "build-"));
// --documents <folder> ships the finished PDFs of documents/batch.py.
const flag = process.argv.indexOf("--documents");
const documents = flag > 0 ? resolve(process.argv[flag + 1]) : null;
// The public site ships the 651-drug pack (D131). Pass --sample to assemble the fictional fixture instead.
const wanted = process.argv.includes("--sample") ? "replay-v1" : "track-a-v1-names";
const pins = JSON.parse(await readFile(join(root, "app/pins.json"), "utf8"));
const staged = createHash("sha256").update(await readFile(join(root, "app/public/pack/manifest.json"))).digest("hex");
assert.equal(staged, pins.packs[wanted], "app/public/pack is not " + wanted + ". Stage it with app/scripts/stage-pack.mjs first.");
const api = "https://market-window-live-api.srihangpiboon-siri.workers.dev";
for (const project of ["landing", "app"]) {
  const cwd = join(root, project);
  const outDir = project === "landing" ? output : join(output, "app");
  const vite = pathToFileURL(resolve(cwd, "node_modules/vite/dist/node/index.js")).href;
  const script = 'import {build} from ' + JSON.stringify(vite) +
    '; await build({envDir:false, build:{outDir:' + JSON.stringify(outDir) + ',emptyOutDir:false}})';
  const env = { ...process.env, MW_SKIP_ENV_FILES: "1", VITE_MW_API_BASE: api };
  delete env.MW_STAGE_DIR;
  delete env.TAURI_ENV_PLATFORM;
  const run = spawnSync(process.execPath, ["--input-type=module", "-e", script], { cwd, env, stdio:"inherit" });
  if (run.status !== 0) throw run.error ?? new Error(project + " build failed");
}
// Both entries use one same-origin film. Standalone component previews keep
// their replay controls hidden until the shared script announces readiness.
const tour = join(root, "tools/public-site/tour");
await mkdir(join(output, "tour"));
for (const file of ["tour.js", "tour.css", "film.mp4", "poster.jpg", "chapters.jpg", "th.vtt", "en.vtt"]) {
  const bytes = await readFile(join(tour, file));
  assert(bytes.length > 0 && bytes.length < 25 * 1024 ** 2, "Invalid release asset " + file);
  if (file === "film.mp4") assert.equal(bytes.toString("ascii", 4, 8), "ftyp");
  if (file.endsWith(".vtt")) assert.equal(bytes.toString("ascii", 0, 6), "WEBVTT");
  await writeFile(join(output, "tour", file), bytes);
}
const tourHead = '<link rel="stylesheet" href="/tour/tour.css">\n<script defer src="/tour/tour.js"></script>';
for (const page of ["index.html", "app/index.html"]) {
  const path = join(output, page);
  const original = await readFile(path, "utf8");
  assert.equal(original.split("</head>").length, 2);
  await writeFile(path, original.replace("</head>", tourHead + "\n</head>"));
}
// Older editions stay in the staging folder. Only the pinned one is released.
for (const name of await readdir(join(output, "app/g3")))
  if (name !== pins.g3) await rm(join(output, "app/g3", name), { recursive: true });
assert.equal(JSON.parse(await readFile(join(output, "app/g3-pages.json"), "utf8")).g3, pins.g3, "Stage the pack again: its page index is old");
if (documents) {
  const files = {};
  for (const entry of JSON.parse(await readFile(join(documents, "index.json"), "utf8"))) {
    assert.match(entry.file_name, /^[a-z]+\/[a-z0-9-]+\.pdf$/);
    const bytes = await readFile(join(documents, entry.file_name));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), entry.sha256, entry.file_name);
    const target = join(output, "documents", entry.file_name);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, bytes);
    const subject = entry.drug_id ?? parseInt(entry.file_name.split("/")[1]);
    files[[entry.kind, subject, entry.language].join("|")] = [entry.file_name, bytes.length];
  }
  await writeFile(join(output, "documents/app.json"), JSON.stringify({ g3: pins.g3, files }) + "\n");
}
const read = name => readFile(join(output, name), "utf8");
const html = await read("index.html");
assert.equal(html.match(/href="\/app\/"/g)?.length, 3);
assert(!html.includes("/login/") && !(await readdir(output)).includes("login"));
assert.match(await read("manual/index.html"), /id="manual-root"/);
assert.match(await read("app/index.html"), /src="\.\/assets\//);
const landing = (await read("_headers")).replaceAll("\r\n", "\n");
const app = (await read("app/_headers")).replaceAll("\r\n", "\n");
assert(landing.startsWith("/*\n") && app.startsWith("/*\n") && app.includes(api));
// Keep the two CSP rules disjoint. Overlapping CSPs would block the API on /app/.
const rules = landing.replace(/^\/\*$/m, "/") + "\n" + landing.replace(/^\/\*$/m, "/manual/*") + "\n" +
  app.replace(/^\/\*$/m, "/app/*").replace(/^\/pack\/\*$/m, "/app/pack/*") +
  (documents ? "\n/documents/*\n  Content-Security-Policy: frame-ancestors 'none'\n  X-Content-Type-Options: nosniff\n  Cache-Control: no-cache\n" : "");
await writeFile(join(output, "_headers"), rules + "\n/tour/*\n  Cache-Control: public, max-age=0, must-revalidate\n  X-Content-Type-Options: nosniff\n");
await rm(join(output, "app", "_headers"));
// Monitor reports cite the Thai price file at its address from when the app was at the site root.
await writeFile(join(output, "_redirects"), "/thai/* /app/thai/:splat 301\n");
console.log(output);
