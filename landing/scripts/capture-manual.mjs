import { mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const origin = "http://localhost:4173";
const output = new URL("../public/shots/manual/", import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.MW_CHROMIUM_EXECUTABLE });
const results = {};
let failures = 0;

async function capture(page, suffix, name, frameSelector, targets, ready) {
  try {
    if (ready) await page.locator(ready).first().waitFor({ timeout: 90000 });
    const frame = page.locator(frameSelector).first();
    await frame.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready);
    const box = await frame.boundingBox();
    const png = await frame.screenshot({ animations: "disabled" });
    const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
    const width = view.getUint32(16);
    const rawHeight = view.getUint32(20);
    const height = Math.min(rawHeight, Math.round(820 * rawHeight / box.height));
    const marks = [];
    for (const selector of targets) {
      const target = await frame.locator(selector).first().boundingBox();
      if (!target) throw new Error("Missing target " + selector);
      marks.push({
        x: 100 * (target.x + target.width / 2 - box.x) / box.width,
        y: 100 * (target.y + target.height / 2 - box.y) / (box.height * height / rawHeight),
      });
    }
    const file = name + "-" + suffix + ".webp";
    let encoded;
    for (const quality of [85, 70, 55, 40, 25]) {
      encoded = spawnSync("ffmpeg", ["-v", "error", "-f", "image2pipe", "-i", "pipe:0", "-vf", `crop=${width}:${height}:0:0:exact=1`, "-c:v", "libwebp", "-quality", String(quality), "-f", "webp", "pipe:1"], { input: png, maxBuffer: 8_000_000 });
      if (encoded.status !== 0) throw encoded.error ?? new Error(encoded.stderr.toString());
      if (encoded.stdout.length <= 250000) break;
    }
    if (encoded.stdout.length > 250000) throw new Error("Screenshot exceeds size limit");
    await writeFile(new URL(file, output), encoded.stdout);
    results[name + "-" + suffix] = { file, width, height, marks };
    console.log(file, encoded.stdout.length);
  } catch (error) {
    failures++;
    console.error(name, suffix, String(error));
  }
}

async function session(lang, width) {
  const suffix = lang + (width === 390 ? "-phone" : "");
  const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: width === 390 ? 1 : 2, reducedMotion: "reduce" });
  const app = origin + "/app/?lang=" + lang;
  try {
    await page.goto(app);
    await page.locator("#home-q").fill("metformin");
    await capture(page, suffix, "search", ".band-inner", ["#home-q", "#home-results a"], "#home-results a");
    await page.locator("#home-q").fill("zzznomatchzz");
    await capture(page, suffix, "no-result", ".band-inner", ["#home-results .rg:last-child .rg-empty"], "#home-results .rg:last-child .rg-empty:not([role=status])");
    await page.goto(app + "#/live/metformin");
    await capture(page, suffix, "facts", ".sum", [".fig-1", ".fig-2", ".fig:nth-child(3)", ".fig:last-child", ".sum-meta"], ".sum-figs");
    await capture(page, suffix, "market", ".live-chart", [".live-key li:nth-child(1)", ".live-key li:nth-child(2)", ".live-key li:nth-child(3)", ".live-key li:nth-child(4)"], ".live-chart .live-bar");
    const price = page.locator(".thp-table input").first();
    if (await price.count()) await price.check();
    await capture(page, suffix, "prices", ".thp-table", ["tbody input", "tbody .thp-num"], ".thp-table tbody tr");
    await capture(page, suffix, "awards", ".egp-table", ["tbody td:nth-child(2)", "tbody td:nth-child(5)", "tbody .egp-winners"], ".egp-table tbody tr");
    const competitors = page.getByTestId("live-competitors-details").locator("summary");
    if (await competitors.count()) await competitors.click();
    await capture(page, suffix, "competitors", "[data-testid=live-competitors]", ["summary"], "[data-testid=live-competitors] tbody tr");
    await capture(page, suffix, "patents", "[data-testid=live-patents]", [".live-timeline", "tbody a"], ".live-timeline");
    await page.goto(app + "#/monitor");
    await page.locator("#mon-ingredient").fill("metformin");
    await page.locator('input[value="weekly"]').check();
    await capture(page, suffix, "monitor", "[data-testid=monitor-form]", ["#mon-ingredient", "fieldset", ".mon-limits"], "#mon-weekday");
    await page.getByTestId("monitor-watchlist").getByRole("row").filter({ hasText: "metformin" }).getByRole("button").click();
    await capture(page, suffix, "report", ".monitor-right", ["h2", "a"], ".monitor-right a");
    await capture(page, suffix, "limits", ".monitor-disclaimer", [":scope"], ".monitor-disclaimer");
  } catch (error) {
    failures++;
    console.error(suffix, String(error));
  } finally {
    await page.close();
  }
}

try {
  await Promise.all(["th", "en"].flatMap(lang => [1366, 390].map(width => session(lang, width))));
  await writeFile(new URL("shots.json", output), JSON.stringify(Object.fromEntries(Object.entries(results).sort()), null, 2) + "\n");
} finally {
  await browser.close();
}
if (failures) process.exitCode = 1;
