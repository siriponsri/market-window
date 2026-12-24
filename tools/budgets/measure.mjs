// Measures docs/evidence/BUDGETS-PROTOCOL.md.
// Usage: node tools/budgets/measure.mjs <site url> <output.json> [--trials 20] [--only speed|a11y]
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const need = createRequire(join(fileURLToPath(new URL("../../app/", import.meta.url)), "package.json"));
const { chromium } = need("@playwright/test");
const { AxeBuilder } = need("@axe-core/playwright");

const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const site = args[0].replace(/\/$/, ""), out = args[1];
const trials = Number(option("--trials", 20)), only = option("--only", "");
const DRUG = "#/drug/U%3A53AXN4NNHX", LIMIT = 30000;
const browser = await chromium.launch({ executablePath: process.env.MW_CHROMIUM_EXECUTABLE });
const report = { site, measuredAt: new Date().toISOString(), browser: browser.version(), speed: [], a11y: [], reflow: [] };

async function phone(lang) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 100, downloadThroughput: 10e6 / 8, uploadThroughput: 10e6 / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const net = { bytes: 0 };
  cdp.on("Network.loadingFinished", (event) => (net.bytes += event.encodedDataLength));
  return { context, page, net, url: (hash) => `${site}/app/?lang=${lang}${hash}` };
}

async function dossier(lang) {
  const { context, page, net, url } = await phone(lang);
  let ms = LIMIT;
  const begin = performance.now();
  try {
    await page.goto(url(DRUG), { waitUntil: "commit", timeout: LIMIT });
    await page.locator("[data-testid=decision-finding]").waitFor({ timeout: LIMIT });
    ms = performance.now() - begin;
    await page.waitForLoadState("networkidle", { timeout: LIMIT });
  } catch (error) { console.log("failed trial:", error.message.split("\n")[0]); }
  await context.close();
  return { ms: Math.round(ms), bytes: net.bytes };
}

async function search(lang) {
  const { context, page, url } = await phone(lang);
  let ms = LIMIT;
  try {
    await page.goto(url("#/"), { timeout: LIMIT });
    await page.locator("#home-q").waitFor({ timeout: LIMIT });
    await page.waitForLoadState("networkidle", { timeout: LIMIT });
    await page.evaluate(() => {
      const box = document.querySelector("#home-q");
      window.__feedback = new Promise((done) => box.addEventListener("keydown", () => {
        const begin = performance.now();
        const seen = () => document.querySelector("#home-results li a") && (watch.disconnect(), done(performance.now() - begin));
        const watch = new MutationObserver(seen);
        watch.observe(document.body, { childList: true, subtree: true });
      }, { once: true, capture: true }));
    });
    await page.locator("#home-q").press("s");
    ms = await Promise.race([page.evaluate(() => window.__feedback), new Promise((done) => setTimeout(done, LIMIT, LIMIT))]);
  } catch (error) { console.log("failed trial:", error.message.split("\n")[0]); }
  await context.close();
  return Math.round(ms);
}

const rank = (values, p) => values.toSorted((a, b) => a - b)[Math.ceil(p * values.length) - 1];

if (only !== "a11y") {
  for (let n = 0; n < trials; n++) for (const lang of ["th", "en"]) {
    const first = await dossier(lang);
    report.speed.push({ lang, trial: n + 1, dossierMs: first.ms, bytes: first.bytes, searchMs: await search(lang) });
  }
  report.summary = Object.fromEntries(["th", "en", "all"].map((lang) => {
    const rows = report.speed.filter((row) => lang === "all" || row.lang === lang);
    const dossierP75 = rank(rows.map((r) => r.dossierMs), 0.75), searchP95 = rank(rows.map((r) => r.searchMs), 0.95), maxBytes = Math.max(...rows.map((r) => r.bytes));
    return [lang, { trials: rows.length, dossierP50: rank(rows.map((r) => r.dossierMs), 0.5), dossierP75, searchP95, maxBytes,
      pass: { dossier: dossierP75 <= 3000, transfer: maxBytes <= 1048576, search: searchP95 <= 200 } }];
  }));
  console.log(JSON.stringify(report.summary, null, 1));
}

if (only !== "speed") {
  const modules = ["", "/scientific", "/competitor", "/market", "/patent", "/regulatory", "/fto"].map((m) => "/app/" + DRUG + m);
  const pages = ["/", "/manual/", "/app/#/", "/app/#/monitor", "/app/#/portfolio", ...modules];
  const open = async (path, lang, theme, width) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: "reduce" });
    await context.addInitScript(([lang, theme]) => { try { localStorage.setItem("mw-lang", lang); localStorage.setItem("mw-theme", theme); } catch {} }, [lang, theme]);
    const page = await context.newPage();
    const [base, hash = ""] = path.split("#");
    await page.goto(`${site}${base}?lang=${lang}&theme=${theme}${hash && "#" + hash}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    return { context, page };
  };
  for (const path of pages) for (const lang of ["th", "en"]) {
    for (const theme of ["light", "dark"]) for (const width of [390, 1440]) {
      const { context, page } = await open(path, lang, theme, width);
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const shown = await page.evaluate(() => ({ lang: document.documentElement.lang, theme: document.documentElement.dataset.theme ?? null, tables: document.querySelectorAll("main h2").length }));
      report.a11y.push({ path, lang, theme, width, shown, violations: result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((node) => node.target.join(" ")).slice(0, 5) })) });
      if (result.violations.length) console.log(path, lang, theme, width, result.violations.map((v) => `${v.id} x${v.nodes.length}`).join(", "));
      await context.close();
    }
    const { context, page } = await open(path, lang, "light", 320);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    report.reflow.push({ path, lang, over });
    if (over > 0) console.log("sideways scroll at 320 px:", path, lang, over);
    await context.close();
  }
  console.log("axe runs", report.a11y.length, "with violations", report.a11y.filter((r) => r.violations.length).length, "reflow failures", report.reflow.filter((r) => r.over > 0).length);
}
await writeFile(out, JSON.stringify(report, null, 1) + "\n");
await browser.close();
