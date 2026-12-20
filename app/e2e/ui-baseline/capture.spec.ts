import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { arch, platform, release } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const td = (id: string) => `[data-testid="${id}"]`;
const drug = "#/drug/FICTIONAL%20SAMPLE%201";
const moxi = "#/drug/U%3AU188XYD42P";
const market = drug + "/market";
const research = drug + "/research";
const locator = drug + "/locator";
const heading = "main h1";
const loading = 'main .state[role="status"]:visible';
const alert = 'main [role="alert"]';
type Step = (page: Page) => Promise<void>;
type State = { name: string; hash: string; marker: string; text: RegExp; prepare?: Step; kind?: "loading" | "error" };
const states: State[] = [];
function add(name: string, hash: string, marker: string, text: RegExp, prepare?: Step, kind?: State["kind"]) {
  states.push({ name, hash, marker, text, prepare, kind });
}
const click = (selector: string): Step => (p) => p.locator(selector).first().click();
const sample = /FICTIONAL SAMPLE 1|ตัวอย่างสมมติ\s*1/i;
const start = /Open one drug|เปิด.*ยา/;
const missing = /This drug is not in the pack|ไม่มียานี้ในชุดข้อมูล/;
const packWait = /Verifying the data pack|กำลังตรวจสอบชุดข้อมูล/;
add("start", "#/", heading, start);
add("replay", "#/replay", td("replay-banner"), /\d/);
add("portfolio", "#/portfolio", "main .empty, " + td("portfolio-empty"), /\p{L}/u);
add("global-scout", "#/scout", td("scout-rank"), /\d/);
const incompatible = /The installed edition is not compatible with the base pack|รุ่นข้อมูลที่ติดตั้งไม่เข้ากับชุดข้อมูลหลัก/;
add("global-fto", "#/fto", 'main .notice[role="status"]', incompatible);
add("global-patent", "#/patent", 'main .notice[role="status"]', incompatible);
add("drug-overview", drug, heading, sample);
add("drug-market", market, td("pk-source"), /NHS/);
add("drug-scout", drug + "/scout", td("scout-rank"), /\d/);
add("drug-competitor", drug + "/competitor", td("competitor-roles"), /FIC-TRIAL-1/);
add("drug-scientific", moxi + "/scientific", 'main .notice[role="status"]', incompatible);
add("drug-regulatory", drug + "/regulatory", td("regulatory-map"), /Thailand|ไทย/);
add("drug-patent", moxi + "/patent", 'main .notice[role="status"]', incompatible);
add("drug-fto", moxi + "/fto", 'main .notice[role="status"]', incompatible);
add("drug-studio", drug + "/studio", td("base-revenue"), /100,?000/);
add("drug-research", research, td("er-gain"), /20\.54/);
add("locator-real", locator, td("loc-attribution"), /Bosch Research/);

for (const [slug, id, title] of [
  ["solifenacin", "A8910SQJ1U", /solifenacin/i],
  ["gadolinium", "AZV954TZ9N", /gadolinium/i],
  ["moxifloxacin", "U188XYD42P", /moxifloxacin/i],
] as const) {
  const hash = "#/replay/U%3A" + id;
  add("replay-" + slug, hash, td("replay-case") + " h1", title);
  add("replay-" + slug + "-reveal", hash, td("replay-class"), /Miss|False alarm|Catch|\p{Script=Thai}/u, async (p) => {
    await p.getByTestId(slug === "gadolinium" ? "replay-decide-later" : "replay-decide-fto").check();
    await p.getByTestId("replay-reveal").click();
  });
}
add("replay-source-drawer", "#/replay/U%3AA8910SQJ1U", ".drawer.open", /\p{L}/u, click(td("replay-citation")));
add("overview-source-drawer", drug, ".drawer.open", /\p{L}/u, click('button:is([aria-label="Source 3"],[aria-label="แหล่งข้อมูล 3"])'));
add("overview-model-details", drug, "details.more[open] p", /\d/, click("main details.more summary"));
add("forecast-target-changed", drug, td("target-shown"), /2099|2642/, async (p) => {
  await p.getByTestId("target-input").fill("2099-03-01");
  await expect(p.getByTestId("gap-hatch")).toBeVisible();
});
add("forecast-real-table", market, "details.pk-table[open] table", /\d/, click("details.pk-table summary"));
add("forecast-real-alternate", market, td("pk-chart"), /\d/, async (p) => {
  const select = p.getByTestId("pk-select");
  await expect(p.getByTestId("pk-chart")).toBeVisible();
  const before = await p.getByTestId("pk-caption").innerText();
  await select.selectOption({ index: 1 });
  await expect(p.getByTestId("pk-caption")).not.toHaveText(before);
});
const demo = click(td("fc-demo-toggle"));
add("forecast-synthetic", market, td("fc-formula"), /×/, demo);
add("forecast-stale-withheld", market, td("fc-withheld"), /Results withheld|\p{Script=Thai}/u, async (p) => {
  await demo(p);
  await p.getByTestId("fc-stale-demo").click();
  await expect(p.getByTestId("fc-panel")).toHaveAttribute("data-binding", "STALE");
});
add("locator-synthetic", locator, td("loc-claim"), /SYNTHETIC/, click(td("loc-source-synthetic")));
add("locator-synthetic-unresolved", locator, td("loc-unresolved"), /\p{L}/u, async (p) => {
  await p.getByTestId("loc-source-synthetic").click();
  await p.getByTestId("loc-filter").click();
  await expect(p.getByTestId("loc-limitation")).toHaveCount(1);
});
add("locator-real-alternate", locator, td("loc-claim"), /\p{L}/u, async (p) => {
  const claim = p.getByTestId("loc-claim");
  const before = await claim.innerText();
  await p.getByTestId("loc-claim-select").selectOption({ index: 3 });
  await expect(claim).not.toHaveText(before);
});
add("market-observations-expanded", market, "details[open] " + td("market-table"), /2025/, async (p) => {
  const summary = p.locator("details:has(" + td("market-table") + ") summary").first();
  await summary.click();
  await expect(p.getByTestId("market-table").first()).toBeHidden();
  await summary.click();
});
add("market-source-drawer", market, '.g3b-drawer.open', /\p{L}/u, click(td("market-table") + " tbody button"));
add("regulatory-source-drawer", drug + "/regulatory", ".g3b-drawer.open", /\p{L}/u, click("main table tbody button"));
add("competitor-source-drawer", drug + "/competitor", ".g3b-drawer.open", /\p{L}/u, click(td("competitor-roles") + " tbody button"));

add("research-trace-drawer", research, ".drawer.open[data-testid='rp-drawer']", /\p{L}/u, click(td("rp-item") + " button"));
add("research-wf005-identity", "#/drug/WF005/research", "details[open] .rp-identity", /bcd0abcc/, click("main details summary"));
add("research-fixture-stale", research + "?fixture=stale", td("rp-stale"), /\p{L}/u);
add("fallback-unknown-path", "#/unknown-baseline-route", heading, start);
add("fallback-unknown-module", drug + "/unknown-baseline-module", heading, sample);
add("fallback-unknown-drug", "#/drug/NO%20SUCH%20DRUG", heading, missing);
add("fallback-unknown-replay", "#/replay/NO%20SUCH%20CASE", heading, missing);
add("error-pack", "#/", alert + " code", /manifest\.json|baseline/, undefined, "error");
add("error-research", research + "?fixture=current", alert + " h2", /Research evidence could not be loaded|โหลดหลักฐานงานวิจัยไม่สำเร็จ/, undefined, "error");
add("loading-pack", "#/", loading + " h2", packWait, undefined, "loading");
add("loading-research", research, 'main .rp-state[role="status"] h2', packWait, undefined, "loading");

function machineChecks() {
  const separators = [];
  const borders = [];
  const shadows = [];
  const pills = [];
  const visible = (el: Element) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
    !el.closest('[aria-hidden="true"], details:not([open]) > :not(summary)') &&
    el.getClientRects().length > 0;
  const identify = (el: Element) => ({
    tag: el.localName, id: el.id, class: el.getAttribute("class"), testId: el.getAttribute("data-testid"),
  });
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const content = node.textContent!.trim();
    const matches = content.replace(/\d\s*(?:[–—]|--)\s*(?=\d)/gu, "").match(/[·•—–]|--/gu);
    const parent = node.parentElement!;
    if (!matches || !visible(parent)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    if (Array.from(range.getClientRects()).some((r) => r.width && r.height)) {
      separators.push({ ...identify(parent), text: content, matches });
    }
  }
  for (const el of document.body.querySelectorAll("*")) {
    if (!visible(el)) continue;
    const style = getComputedStyle(el);
    const sides = ["top", "right", "bottom", "left"].filter((side) =>
      parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0);
    if (sides.length === 1) borders.push({
      ...identify(el), side: sides[0], border: style.getPropertyValue(`border-${sides[0]}`),
    });
    if (style.boxShadow !== "none") shadows.push({ ...identify(el), boxShadow: style.boxShadow });
    const radii = [style.borderTopLeftRadius, style.borderTopRightRadius,
      style.borderBottomLeftRadius, style.borderBottomRightRadius];
    const height = el.getBoundingClientRect().height;
    if (radii.some((r) => r.endsWith("px") && parseFloat(r) >= 999) ||
        (el.matches(".chip,.tag,[class*='pill']") && height > 0 &&
          radii.every((r) => r.endsWith("px") && parseFloat(r) >= height / 2))) {
      pills.push({ ...identify(el), radii });
    }
  }
  return { separators, borders, shadows, pills };
}

test.skip(process.env.MW_UI_BASELINE !== "1", "Set MW_UI_BASELINE=1 to capture the UI baseline");
test("capture opt-in UI baseline matrix", async ({ browser, baseURL }) => {
  test.setTimeout(30 * 60_000);
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  const baseSha = git("rev-parse", "HEAD");
  const repeat = process.env.MW_UI_BASELINE_REPEAT ?? "1";
  expect(["1", "2"]).toContain(repeat);
  const relative = `local-data/ui-audit/baseline-${baseSha.slice(0, 7)}${repeat === "2" ? "-rep2" : ""}`;
  for (const name of ["manifest.json", "checks.json", "noise.json", "start/en-light-1920.png"]) {
    expect(git("check-ignore", "--", `${relative}/${name}`)).toBe(`${relative}/${name}`);
  }
  const output = join(root, relative);
  mkdirSync(output, { recursive: true });
  async function identity(path: string) {
    const response = await fetch(new URL(path, baseURL));
    expect(response.ok, path).toBe(true);
    const bytes = Buffer.from(await response.arrayBuffer());
    return { sha256: createHash("sha256").update(bytes).digest("hex"), metadata: JSON.parse(bytes.toString()) };
  }
  const pack = await identity("/pack/pack.json");
  const pins = (await identity("/pack/manifest.json")).sha256;
  const manifest = {
    baseSha, browser: browser.version(), os: { platform: platform(), release: release(), arch: arch() },
    dpr: 1, pack, packManifestSha256: pins, mwE2eFull: process.env.MW_E2E_FULL ?? null,
    startedAt: new Date().toISOString(), completedAt: "", states: states.map(({ name, hash, kind }) => ({
      name, hash, kind: kind ?? "loaded",
    })), captures: [] as Record<string, unknown>[],
  };
  const checks: Record<string, Awaited<ReturnType<typeof machineChecks>>> = {};
  const failures: string[] = [];
  try {
    for (const state of states) {
      for (const [width, height] of [[1920, 1080], [1366, 768], [390, 844]]) {
        for (const lang of ["en", "th"] as const) {
          for (const theme of ["light", "dark"] as const) {
            const key = `${state.name}/${lang}-${theme}-${width}.png`;
            const result: Record<string, unknown> = { key, width, height, lang, theme, startedAt: new Date().toISOString() };
            manifest.captures.push(result);
            const page = await browser.newPage({
              baseURL, viewport: { width, height }, deviceScaleFactor: 1, locale: "en-US",
              colorScheme: "light", reducedMotion: "reduce", timezoneId: "UTC",
            });
            try {
              page.setDefaultTimeout(8000);
              await page.clock.setFixedTime(new Date("2026-12-13T00:00:00Z"));
              const member = state.name === "error-research" ? /\/assets\/FIXTURE-pane-[^/]+\.js$/
                : state.name === "loading-research" ? /\/research\/[a-f0-9]{64}\/sources\.json$/
                : "**/pack/manifest.json";
              if (state.kind === "error") {
                await page.route(member, (route) => route.fulfill({ status: 503, body: "baseline fixture unavailable" }));
              }
              let unblock: (() => void) | undefined;
              if (state.kind === "loading") {
                const gate = new Promise<void>((resolve) => { unblock = resolve; });
                await page.route(member, async (route) => { await gate; await route.abort(); });
              }
              try {
                await page.goto("/" + state.hash, { waitUntil: "domcontentloaded", timeout: 20_000 });
                await page.getByRole("button", { name: lang === "th" ? "ไทย" : "EN", exact: true }).click();
                await page.getByRole("button", { name: {
                  en: { light: "Light theme", dark: "Dark theme" },
                  th: { light: "ธีมสว่าง", dark: "ธีมมืด" },
                }[lang][theme], exact: true }).click();
                const html = page.locator("html");
                await expect(html).toHaveAttribute("lang", lang);
                await expect(html).toHaveAttribute("data-theme", theme);
                await state.prepare?.(page);
                const marker = page.locator(state.marker).first();
                await expect(marker).toBeVisible({ timeout: 8000 });
                await expect(marker).toContainText(state.text, { timeout: 4000 });
                result.fonts = await page.evaluate(async () => {
                  const fonts = await Promise.all([
                    document.fonts.load('16px "Source Sans 3"', "Aa"),
                    document.fonts.load('16px "Noto Sans Thai"', "ก"),
                  ]);
                  await document.fonts.ready;
                  if (fonts.some((family) => !family.length)) throw new Error("Bundled font family not found");
                  return fonts.flat().map(({ family, weight, style, status }) => ({ family, weight, style, status }));
                });
                await page.evaluate(async () => {
                  window.scrollTo(0, 0);
                  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
                });
                if (state.kind !== "loading") await expect(page.locator(loading)).toHaveCount(0, { timeout: 5000 });
                result.loadingVisible = (await page.locator(loading).count()) > 0;
                expect(result.loadingVisible, "loading marker at capture").toBe(state.kind === "loading");
                checks[key] = await page.evaluate(machineChecks);
                await page.screenshot({ path: join(output, key), fullPage: true, timeout: 60_000, animations: "disabled", caret: "hide" });
                result.status = "PASS";
              } finally {
                unblock?.();
                if (unblock) await page.unrouteAll({ behavior: "wait" });
              }
            } catch (error) {
              result.status = "FAIL";
              result.error = error instanceof Error ? error.message : String(error);
              console.error(key + ": " + String(result.error).split("\n")[0]);
              failures.push(`${key}: ${result.error}`);
            } finally {
              result.completedAt = new Date().toISOString();
              await page.close();
            }
          }
        }
      }
      console.log(`Captured state ${state.name}. Failures so far: ${failures.length}`);
    }
  } finally {
    manifest.completedAt = new Date().toISOString();
    writeFileSync(join(output, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
    writeFileSync(join(output, "checks.json"), JSON.stringify(checks) + "\n");
  }
  expect(failures).toEqual([]);
});
