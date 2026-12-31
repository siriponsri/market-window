import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const origin = process.env.MW_MANUAL_ORIGIN ?? "http://localhost:4173";
// --search retakes only the search pictures and keeps the rest.
const searchOnly = process.argv.includes("--search");
// --prepared retakes only the pictures of a prepared dossier and keeps the rest.
const preparedOnly = process.argv.includes("--prepared");
const output = new URL("../public/shots/manual/", import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.MW_CHROMIUM_EXECUTABLE });
const results = {};
const images = new Map();
let failures = 0;

async function capture(page, suffix, name, frameSelector, targets, ready, startAt) {
  try {
    if (ready) await page.locator(ready).first().waitFor({ timeout: 90000 });
    const frame = page.locator(frameSelector).first();
    const elements = await Promise.all(targets.map(selector => frame.locator(selector).first().elementHandle()));
    await page.evaluate(() => document.fonts.ready);
    const marks = await page.evaluate(async elements => {
      const first = elements[0].closest(".live-chart") || elements[0];
      first.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      const scrollers = [document.scrollingElement];
      for (let node = first.parentElement; node; node = node.parentElement) {
        if (/(auto|scroll)/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight) {
          scrollers.unshift(node);
          break;
        }
      }
      const scroller = scrollers[0];
      const start = scroller.scrollTop;
      const offsets = [0];
      for (let distance = 24; distance < innerHeight; distance += 24) offsets.push(-distance, distance);
      for (const offset of offsets) {
        scroller.scrollTop = start + offset;
        await new Promise(resolve => requestAnimationFrame(resolve));
        const boxes = elements.map(el => el.getBoundingClientRect());
        const visible = boxes.every(({x, y, width, height}, i) => {
          if (!width || !height || x < 0 || y < 0 || x + width > innerWidth || y + height > innerHeight) return false;
          const el = elements[i];
          return [[1, 1], [width - 1, 1], [1, height - 1], [width - 1, height - 1], [width / 2, height / 2]].every(([dx, dy]) => {
            const hit = document.elementFromPoint(x + dx, y + dy);
            return hit && (el.contains(hit) || (hit.contains(el) && hit.closest("section, main") === el.closest("section, main") && hit !== document.body && hit !== document.documentElement));
          });
        });
        if (visible) return boxes.map(({x, y, width, height}) => ({
          x: x * 100 / innerWidth, y: y * 100 / innerHeight,
          width: width * 100 / innerWidth, height: height * 100 / innerHeight,
        }));
      }
      throw new Error("Targets do not fit unobstructed in the viewport");
    }, elements);
    if (startAt) {
      // Widen the second target so it starts at a neighbouring cell of the same row.
      const x = (await frame.locator(startAt).first().boundingBox()).x * 100 / page.viewportSize().width;
      marks[1].width += marks[1].x - x;
      marks[1].x = x;
    }
    const png = await page.screenshot({ animations: "disabled" });
    const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
    const width = view.getUint32(16);
    const height = view.getUint32(20);
    const file = name + "-" + suffix + ".webp";
    let encoded;
    for (const quality of [85, 70, 55, 40, 25]) {
      encoded = spawnSync("ffmpeg", ["-v", "error", "-f", "image2pipe", "-i", "pipe:0", "-c:v", "libwebp", "-quality", String(quality), "-f", "webp", "pipe:1"], { input: png, maxBuffer: 8_000_000 });
      if (encoded.status !== 0) throw encoded.error ?? new Error(encoded.stderr.toString());
      if (encoded.stdout.length <= 250000) break;
    }
    if (encoded.stdout.length > 250000) throw new Error("Screenshot exceeds size limit");
    images.set(file, encoded.stdout);
    results[name + "-" + suffix] = { file, width, height, marks };
    console.log(file, encoded.stdout.length);
  } catch (error) {
    failures++;
    console.error(name, suffix, String(error));
  }
}

async function awards(page, suffix) {
  await page.locator(".egp-winner").first().waitFor({ timeout: 90000 });
  await capture(page, suffix, "awards", ".egp-table", ["tbody td:nth-child(2)", "tbody td:nth-child(6)", "tbody .egp-winner", "tbody td:first-child"]);
}

async function prepared(page, suffix, app) {
  const drug = app + "#/drug/U%3A53AXN4NNHX";
  await page.goto(drug);
  await capture(page, suffix, "documents", "[data-testid=documents]", ["p a"]);
  await capture(page, suffix, "prepared", "[data-testid=decision]", ["[data-testid=decision-finding]"]);
  await page.goto(drug + "/market");
  await capture(page, suffix, "medicaid", "[data-testid=market-panel]", ["[data-testid=market-national-note]"]);
  await page.locator('[data-testid=market-pack-jump][data-measure="england-items"]').click();
  await capture(page, suffix, "england", '[data-testid=market-panel][data-measure="england-items"]', ["[data-testid=market-england-note]"]);
  await page.goto(drug + "/regulatory");
  await capture(page, suffix, "approvals", "main", ['a[href*="accessdata.fda.gov"]']);
  await page.goto(drug + "/scientific");
  await capture(page, suffix, "studies", "[data-testid=study-table]", ["tbody a"]);
  await page.goto(drug + "/fto");
  await page.locator("#fto-reviewer").fill(suffix.startsWith("th") ? "ผู้ทบทวนตัวอย่าง" : "Example Reviewer");
  await capture(page, suffix, "review-name", "main", ["#fto-reviewer"], '[data-act="verify"]');
  await capture(page, suffix, "review", "tr[data-status=unreviewed]", ['[data-act="verify"]']);
  await page.locator('tr[data-status=unreviewed] [data-act="verify"]').first().click();
  await page.locator("tr[data-status=verified]").first().waitFor();
  await page.goto(app + "#/papers/letter/U%3A53AXN4NNHX");
  await page.getByTestId("paper-form").getByRole("checkbox").first().check();
  await capture(page, suffix, "papers", "main", ["nav.kinds"], "[data-testid=paper-preview] ol li");
  await capture(page, suffix, "letter", "main", ["#route"], "[data-testid=paper-preview] ol li");
  await page.goto(app + "#/workspace");
  await capture(page, suffix, "workspace", "[data-testid=workspace]", [".groups"]);
}

async function session(lang, width) {
  const suffix = lang + (width === 390 ? "-phone" : "");
  const page = await browser.newPage({ viewport: { width, height: width === 390 ? 720 : 800 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
  const app = origin + "/app/?lang=" + lang;
  try {
    await page.addInitScript(() => sessionStorage.setItem("mw-tour-seen-v1", "1"));
    if (preparedOnly) return await prepared(page, suffix, app);
    await page.route("**/api/monitor/**", route => route.request().method() === "GET" ? route.continue() : route.abort());
    await page.goto(app);
    await capture(page, suffix, "search-empty", ".band-inner", ["#home-q"]);
    await page.locator("#home-q").fill("met");
    await capture(page, suffix, "search-partial", ".band-inner", ["#home-q"], "#home-results .rg:last-child a");
    await page.locator("#home-q").fill("metformin");
    await capture(page, suffix, "search", ".band-inner", ["#home-q", "#home-results a"], "#home-results a");
    await page.locator("#home-q").fill("zzznomatchzz");
    await capture(page, suffix, "no-result", ".band-inner", ["#home-results .rg:last-child .rg-empty"], "#home-results .rg:last-child .rg-empty:not([role=status])");
    if (searchOnly) return;
    await prepared(page, suffix, app);
    await page.goto(app + "#/live/metformin");
    await page.locator(".live-chart .live-bar").first().waitFor({ timeout: 90000 });
    await capture(page, suffix, "facts", ".sum", [".fig-1", ".fig-2", ".fig:nth-child(3)", ".fig:last-child", ".sum-meta"], ".sum-figs");
    await capture(page, suffix, "market", ".live-chart", [".live-key li:nth-child(1)", ".live-key li:nth-child(2)", ".live-key li:nth-child(3)", ".live-key li:nth-child(4)"], ".live-chart .live-bar");
    if (width !== 390) {
      await page.locator('.sn-collapse[aria-pressed="false"]').click();
      const price = page.locator(".thp-table input").first();
      await price.check({ timeout: 30000 });
      await capture(page, suffix, "prices", ".thp-table", ["tbody input", "tbody .thp-num", "tbody .thp-name"], ".thp-table tbody tr", "tbody td:nth-child(5)");
      await awards(page, suffix);
      await page.locator('.sn-collapse[aria-pressed="true"]').click();
    }
    const competitors = page.getByTestId("live-competitors-details").locator("summary");
    if (await competitors.count()) {
      await capture(page, suffix, "competitors-closed", "[data-testid=live-competitors]", ["summary"]);
      await competitors.click();
    }
    await capture(page, suffix, "competitors", "[data-testid=live-competitors]", ["summary"], "[data-testid=live-competitors] tbody tr");
    await capture(page, suffix, "patents", "[data-testid=live-patents]", [".live-timeline", "tbody a"], ".live-timeline");
    await page.goto(app + "#/monitor");
    await capture(page, suffix, "monitor-empty", "[data-testid=monitor-form]", ["#mon-ingredient"]);
    await page.locator("#mon-ingredient").fill("metformin");
    await capture(page, suffix, "monitor-typed", "[data-testid=monitor-form]", ["#mon-ingredient"]);
    await page.locator('input[value="weekly"]').check();
    await capture(page, suffix, "monitor", "[data-testid=monitor-form]", ["#mon-ingredient", "fieldset", ".mon-limits"], "#mon-weekday");
    await capture(page, suffix, "limits", ".monitor-disclaimer", [":scope"], ".monitor-disclaimer");
    const watch = '[data-testid="monitor-item"]:has-text("metformin")';
    await capture(page, suffix, "watch", watch, ['[data-testid="monitor-view-report"]'], watch);
    await page.locator(watch).getByTestId("monitor-view-report").click();
    await capture(page, suffix, "report", '[data-testid="monitor-report"]', [".mon-sources a"], ".mon-sources a");
    await capture(page, suffix, "report-summary", '[data-testid="monitor-report"]', ['[data-testid="monitor-section-summary"] .mon-item-text'], ".mon-sources a");
  } catch (error) {
    failures++;
    console.error(suffix, String(error));
  } finally {
    await page.close();
  }
}

try {
  await Promise.all(["th", "en"].flatMap(lang => [1280, 390].map(width => session(lang, width))));
  if (!failures) {
    for (const [file, bytes] of images) await writeFile(new URL(file, output), bytes);
    const kept = searchOnly || preparedOnly ? JSON.parse(await readFile(new URL("shots.json", output), "utf8")) : {};
    await writeFile(new URL("shots.json", output), JSON.stringify(Object.fromEntries(Object.entries({ ...kept, ...results }).sort()), null, 2) + "\n");
  }
} finally {
  await browser.close();
}
if (failures) process.exitCode = 1;
