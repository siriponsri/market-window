import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { problems } from "../overflow-check.ts";
import { shortHeadingLines } from "../research/layout.ts";

const DRUG = encodeURIComponent("FICTIONAL SAMPLE 1");
const path = (lang = "en", theme = "light", module = "market") => `/?lang=${lang}&theme=${theme}#/drug/${DRUG}/${module}`;

async function open(page: Page, lang = "en", theme = "light") {
  await page.goto(path(lang, theme));
  await expect(page.getByTestId("fc-panel")).toBeVisible({ timeout: 12_000 });
  // Real NHS packs are the default view. These tests cover the synthetic edition panel behind the demo toggle.
  await page.getByTestId("fc-demo-toggle").click();
  await expect(page.getByTestId("fc-field").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

const field = (page: Page, name: string) => page.locator(`[data-testid="fc-field"][data-field="${name}"]`);
const cell = (page: Page, name: string, year: number) => field(page, name).locator(`[data-testid="fc-value"][data-year="${year}"]`);

async function expectResultsWithheld(page: Page, state: "STALE" | "INVALID", reason: string) {
  await expect(page.getByTestId("fc-panel")).toHaveAttribute("data-binding", state);
  await expect(page.getByTestId("fc-withheld")).toContainText("Results withheld");
  await expect(page.getByTestId("fc-withheld")).toContainText(reason);
  for (const id of ["fc-value", "fc-field", "fc-basis", "fc-scenarios", "fc-sources", "fc-actions"]) {
    await expect(page.getByTestId(id)).toHaveCount(0);
  }
  await page.getByTestId("fc-diagnostics").locator("summary").click();
  if (!(await page.getByTestId("fc-diagnostics").evaluate((el) => (el as HTMLDetailsElement).open))) await page.getByTestId("fc-diagnostics").locator("summary").click();
  await expect(page.getByTestId("fc-clearance")).toHaveText("No");

  await page.getByTestId("fc-locator-link").click();
  await expect(page.getByTestId("loc-withheld")).toContainText(reason);
  for (const id of ["loc-claim", "loc-summary", "loc-limitation", "loc-passage", "loc-checklist", "loc-pack"]) {
    await expect(page.getByTestId(id)).toHaveCount(0);
  }
  await expect(page.getByTestId("loc-notice")).toBeVisible();
}

test("renders five annual intervals for each of the five fields", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("fc-panel").getByRole("heading", { level: 2 })).toHaveText("Demand and share at launch");
  await expect(page.getByTestId("fc-field")).toHaveCount(5);
  await expect(page.getByTestId("fc-value")).toHaveCount(25);
  for (const name of ["market_units", "entrant_share", "entrant_units", "unit_price", "gross_value"]) await expect(field(page, name).getByTestId("fc-value")).toHaveCount(5);
  await expect(cell(page, "market_units", 1).getByTestId("fc-median")).toHaveText("Median 12,000,000");
  await expect(cell(page, "market_units", 1).getByTestId("fc-range")).toHaveText("80% interval: 9,500,000 to 14,500,000");
  await expect(cell(page, "entrant_share", 3).getByTestId("fc-median")).toHaveText("Median 8%");
  await expect(cell(page, "unit_price", 2).getByTestId("fc-median")).toHaveText("Median 2.20");
  await expect(page.getByTestId("fc-formula")).toHaveText("market units × entrant share × unit price = gross value");
  await expect(page.getByTestId("fc-basis")).toContainText("XTS, 2026");
  await expect(page.getByTestId("fc-basis")).toContainText("2027-Q4");
  await expect(page.getByTestId("fc-horizon")).toHaveText("The first 1 year(s) after launch");
});

test("labels scenario, calibrated, measured and unavailable values apart, with a trace for each", async ({ page }) => {
  await open(page);
  const scenario = cell(page, "market_units", 2);
  await expect(scenario).toHaveAttribute("data-kind", "scenario");
  await expect(scenario.getByTestId("fc-kind")).toHaveText("Scenario");
  await expect(scenario.getByTestId("fc-trace")).toContainText("Scenario SYN-SC-A");

  const calibrated = cell(page, "market_units", 1);
  await expect(calibrated.getByTestId("fc-kind")).toHaveText("Calibrated distribution");
  await expect(calibrated.getByTestId("fc-trace")).toContainText("Source SYN-SRC-1, receipt SYN-RCP-1");

  const measured = cell(page, "unit_price", 1);
  await expect(measured).toHaveAttribute("data-kind", "measured");
  await expect(measured.getByTestId("fc-kind")).toHaveText("Measured");
  await expect(measured.getByTestId("fc-median")).toHaveText("Observed value 2.50");
  await expect(measured.getByTestId("fc-range")).toHaveCount(0);
  await expect(measured.getByTestId("fc-trace")).toContainText("Source SYN-SRC-2, receipt SYN-RCP-2");

  // A scenario is never drawn like a measured value: different text, a dashed card and a hatched bar.
  await expect(scenario).toHaveCSS("border-top-style", "dashed");
  await expect(measured).toHaveCSS("border-top-style", "solid");
  await expect(page.getByTestId("fc-key")).toContainText("An assumption set by an analyst");

  // Every value that is not unavailable carries a source or a scenario id.
  const rows = page.getByTestId("fc-value");
  const n = await rows.count();
  for (let i = 0; i < n; i++) {
    const row = rows.nth(i);
    if ((await row.getAttribute("data-kind")) === "unavailable") continue;
    await expect(row.getByTestId("fc-trace")).toContainText(/Source SYN-SRC-\d, receipt SYN-RCP-\d|Scenario SYN-SC-[A-C]/);
  }
  await expect(page.getByTestId("fc-observed")).toHaveText("Not observed");
});

test("shows the reason when a field cannot be measured, with no number", async ({ page }) => {
  await open(page);
  for (const name of ["unit_price", "gross_value"]) {
    const missing = cell(page, name, 5);
    await expect(missing).toHaveAttribute("data-kind", "unavailable");
    await expect(missing.getByTestId("fc-kind")).toHaveText("Unavailable");
    await expect(missing.getByTestId("fc-reason")).toContainText("No value");
    await expect(missing.getByTestId("fc-median")).toHaveCount(0);
  }
  await expect(cell(page, "unit_price", 5).getByTestId("fc-reason")).toContainText("No price scenario is defined beyond year 4");
});

test("explains the calculation and lists scenarios, sources, actions and the edition", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("fc-how")).toContainText("Multiply by the share the entrant is expected to win");
  await expect(page.getByTestId("fc-how")).toContainText("never multiplies the displayed medians");
  await expect(page.getByTestId("fc-scenarios").getByRole("listitem")).toHaveCount(3);
  await expect(page.getByTestId("fc-sources").getByRole("listitem")).toHaveCount(2);
  await expect(page.getByTestId("fc-actions").getByRole("listitem")).toHaveCount(2);
  await expect(page.getByTestId("fc-edition-id")).toHaveText("SYNTHETIC-EDITION-1");
  await expect(page.getByTestId("fc-binding")).toContainText("Current");
  await expect(page.getByTestId("fc-clearance")).toHaveText("No");
  await expect(page.getByTestId("fc-counts")).toContainText("Unresolved rows");
  await expect(page.getByTestId("fc-synthetic")).toContainText("Synthetic example");
  await expect(page.getByTestId("fc-notice")).toContainText("Qualified counsel determines freedom to operate");
  await expect(page.locator("main")).not.toContainText(/FTO cleared|cleared for launch/i);
});

test("links to the evidence locator of the same edition and back", async ({ page }) => {
  await open(page);
  await page.getByTestId("fc-diagnostics").locator("summary").click();
  await page.getByTestId("fc-locator-link").click();
  await expect(page.getByTestId("loc-claim")).toBeVisible();
  expect(new URL(page.url()).hash).toBe(`#/drug/${DRUG}/locator`);
  await expect(page.getByTestId("loc-edition")).toHaveText("SYNTHETIC-EDITION-1");
  await page.getByTestId("loc-market-link").click();
  await expect(page.getByTestId("fc-panel")).toBeVisible();
});

test("withholds every value, in both views, when the binding is stale", async ({ page }) => {
  await open(page);
  await page.getByTestId("fc-diagnostics").locator("summary").click();
  await page.getByTestId("fc-stale-demo").click();
  await expectResultsWithheld(page, "STALE", "differs from the live case in packetSha256");
  await page.getByRole("link", { name: "Back to demand and share at launch" }).click();
  await page.getByTestId("fc-demo-toggle").click();
  await page.getByTestId("fc-diagnostics").locator("summary").click();
  await page.getByTestId("fc-stale-demo").click();
  await expect(page.getByTestId("fc-value")).toHaveCount(25);
});

for (const { mismatch, id, issueDate } of [
  { mismatch: "same-day forecast ID", id: "SYNTHETIC-OTHER-FORECAST", issueDate: "2026-12-06" },
  { mismatch: "forecast issue date", id: "SYNTHETIC-FORECAST-1", issueDate: "2026-12-05" },
]) {
  test(`withholds every value in both views for a mismatched ${mismatch}`, async ({ page }) => {
    // Intercept the bundled fixture and target the edition reference's id key.
    const entry = /(\{\s*["']?id["']?\s*:\s*["'\x60])SYNTHETIC-FORECAST-1(["'\x60]\s*,\s*["']?issue_date["']?\s*:\s*["'\x60])2026-12-06/g;
    let mutations = 0;
    await page.route("**/assets/*.js", async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(entry, (_match, beforeId: string, beforeDate: string) => {
        mutations++;
        return `${beforeId}${id}${beforeDate}${issueDate}`;
      });
      await route.fulfill({ response, body });
    });
    await page.goto(path());
    await page.getByTestId("fc-demo-toggle").click();
    await expectResultsWithheld(page, "INVALID", "The forecast ID and issue date do not match a forecast this edition binds.");
    expect(mutations).toBe(1);
  });
}

test("renders in Thai with the explanation first", async ({ page }) => {
  await open(page, "th");
  await expect(page.getByTestId("fc-panel").getByRole("heading", { level: 2 })).toHaveText("ความต้องการและส่วนแบ่งเมื่อเปิดตัว");
  await expect(page.getByTestId("fc-formula")).toContainText("จำนวนหน่วยทั้งตลาด × ส่วนแบ่งของผู้เข้าตลาดรายใหม่ × ราคาต่อหน่วย = มูลค่าขายรวม");
  await expect(page.getByTestId("fc-how")).toContainText("ไม่นำค่ากลางที่แสดงมาคูณกันเอง");
  await expect(cell(page, "market_units", 2).getByTestId("fc-kind")).toHaveText("สถานการณ์สมมติ");
  await expect(cell(page, "unit_price", 1).getByTestId("fc-kind")).toHaveText("วัดได้จริง");
  await expect(cell(page, "unit_price", 5).getByTestId("fc-reason")).toContainText("ไม่มีค่า");
  await expect(cell(page, "market_units", 1).getByTestId("fc-range")).toHaveText("ช่วง 80%: 9,500,000 ถึง 14,500,000");
  await expect(page.getByTestId("fc-notice")).toContainText("ที่\u2060ปรึกษา\u2060กฎหมายที่มีคุณสมบัติ");
  await expect(page.getByTestId("fc-binding")).toContainText("ตรงกับกรณีปัจจุบัน");
  await expect(page.getByTestId("fc-clearance")).toHaveText("ไม่ได้ออก");
});

for (const lang of ["en", "th"]) {
  for (const theme of ["light", "dark"]) {
    test(`no horizontal scroll at 390 px, ${lang} ${theme}`, async ({ page }, info) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, lang, theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      expect(await problems(page)).toEqual([]);
      if (theme === "light") await page.getByTestId("fc-panel").screenshot({ path: info.outputPath(`forecast-390-${lang}.png`) });
    });

    test(`axe WCAG 2.2 AA, ${lang} ${theme}`, async ({ page }) => {
      await open(page, lang, theme);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).include('[data-testid="fc-panel"]').analyze();
      const summary = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
      expect(summary, summary.join("\n")).toEqual([]);
    });
  }
}

test("axe passes on the stale state too", async ({ page }) => {
  await open(page);
  await page.getByTestId("fc-diagnostics").locator("summary").click();
  await page.getByTestId("fc-stale-demo").click();
  await expect(page.getByTestId("fc-withheld")).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).include('[data-testid="fc-panel"]').analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});

for (const lang of ["en", "th"]) {
  for (const width of [390, 1280]) {
    test(`no overflow and no short heading or label lines at ${width} px, ${lang}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, lang);
      expect(await problems(page)).toEqual([]);
      expect(await shortHeadingLines(page)).toEqual([]);
      expect(await shortHeadingLines(page, '[data-testid="fc-panel"] dt, [data-testid="fc-panel"] .tag, [data-testid="fc-panel"] .fc-year')).toEqual([]);
    });
  }
}

test("the locator metadata labels leave no one or two word line (Thai)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(path("th", "light", "locator"));
  await expect(page.getByTestId("loc-claim")).toBeVisible({ timeout: 12_000 });
  await page.evaluate(() => document.fonts.ready);
  expect(await shortHeadingLines(page, '[data-testid="loc-pack"] dt, [data-testid="loc-pack"] dd')).toEqual([]);
  await expect(page.getByTestId("loc-clearance")).toHaveText("ไม่ได้ออก");
});


test("printing opens diagnostics and restores the reader state", async ({ page }) => {
  await open(page);
  const diagnostics = page.getByTestId("fc-diagnostics");
  await expect(diagnostics).not.toHaveAttribute("open", "");
  await page.emulateMedia({ media: "print" });
  await expect(diagnostics).toHaveAttribute("open", "");
  await expect(page.getByTestId("fc-edition-id")).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await expect(diagnostics).not.toHaveAttribute("open", "");
});

for (const lang of ["en", "th"]) {
  test(`real dataset status and first finding in the 390 px first view, ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path(lang));
    await expect(page.getByTestId("pk-data-status")).toBeVisible();
    await expect(page.getByTestId("fc-notice")).toHaveCount(1);
    await expect(page.getByTestId("pk-caption")).toContainText("NHSBSA");
    await page.locator("#fc-h").evaluate((el) => el.scrollIntoView({ block: "start" }));
    const status = await page.getByTestId("pk-data-status").boundingBox();
    const finding = await page.getByTestId("pk-chart").locator("h3").boundingBox();
    const footer = await page.locator("footer.legal").boundingBox();
    const notice = await page.getByTestId("fc-notice").boundingBox();
    expect(status!.y).toBeGreaterThanOrEqual(0);
    expect(status!.y + status!.height).toBeLessThanOrEqual(footer!.y);
    expect(finding!.y).toBeGreaterThanOrEqual(0);
    expect(finding!.y + finding!.height).toBeLessThanOrEqual(footer!.y);
    expect(finding!.y + finding!.height).toBeLessThan(notice!.y);
  });
}

test("keyboard switches to the labelled synthetic edition", async ({ page }) => {
  await page.goto(path());
  const toggle = page.getByTestId("fc-demo-toggle");
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("fc-data-status")).toContainText("Synthetic");
  await expect(page.getByTestId("fc-notice")).toHaveCount(1);
  await page.getByTestId("fc-diagnostics").locator("summary").click();
  await expect(page.getByTestId("fc-edition-id")).toHaveText("SYNTHETIC-EDITION-1");
});
