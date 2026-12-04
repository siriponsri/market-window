import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { problems } from "../overflow-check.ts";
import { shortHeadingLines } from "../research/layout.ts";

const DRUG = encodeURIComponent("FICTIONAL SAMPLE 1");
const path = (lang = "en", theme = "light") => `/?lang=${lang}&theme=${theme}#/drug/${DRUG}/locator`;

async function open(page: Page, lang = "en", theme = "light") {
  await page.goto(path(lang, theme));
  await expect(page.getByTestId("loc-claim")).toBeVisible({ timeout: 12_000 });
  await page.evaluate(() => document.fonts.ready);
}

test("renders the claim, its limitations and ranked passages with locators", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Evidence locator");
  await expect(page.getByTestId("loc-claim")).toContainText("SYNTHETIC");
  await expect(page.getByTestId("loc-limitation")).toHaveCount(3);
  await expect(page.getByTestId("loc-summary")).toContainText("2 of 3 limitations have a candidate passage. 1 unresolved.");
  const first = page.getByTestId("loc-limitation").first();
  await expect(first.getByTestId("loc-passage")).toHaveCount(2);
  await expect(first.getByTestId("loc-passage").first()).toContainText("Rank 1");
  await expect(first.getByTestId("loc-passage").first()).toContainText("SYNTHETIC-DOC-A");
  await expect(first.getByTestId("loc-locator").first()).toHaveText("[0007]");
  await expect(first.getByTestId("loc-passage").nth(1)).toContainText("Rank 2");
  await expect(page.getByTestId("loc-clearance")).toHaveText("No");
  await expect(page.getByTestId("loc-pack")).toContainText("SYNTHETIC-METHOD-0.0");
  await expect(page.getByTestId("loc-synthetic")).toContainText("Synthetic example");
});

test("shows the unresolved state without any passage and filters to it", async ({ page }) => {
  await open(page);
  const lim = page.locator('[data-testid="loc-limitation"][data-status="UNRESOLVED_LIMITATION"]');
  await expect(lim).toHaveCount(1);
  await expect(lim.getByTestId("loc-status")).toContainText("Unresolved limitation");
  await expect(lim.getByTestId("loc-unresolved")).toContainText("does not show that the limitation is absent");
  await expect(lim.getByTestId("loc-passage")).toHaveCount(0);
  await page.getByTestId("loc-filter").click();
  await expect(page.getByTestId("loc-limitation")).toHaveCount(1);
  await expect(page.getByTestId("loc-filter")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("loc-filter").click();
  await expect(page.getByTestId("loc-limitation")).toHaveCount(3);
});

test("keeps the counsel notice visible in both languages and never claims clearance", async ({ page }) => {
  await open(page);
  const notice = page.getByTestId("loc-notice");
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("not a legal opinion and not a freedom-to-operate clearance");
  await expect(notice).toContainText("Qualified counsel determines freedom to operate");
  await page.getByTestId("loc-filter").click();
  await expect(notice).toBeVisible();
  await open(page, "th");
  await expect(page.getByTestId("loc-notice")).toContainText("ไม่ใช่ความเห็นทางกฎหมาย");
  await expect(page.getByTestId("loc-notice")).toContainText("ที่ปรึกษากฎหมายที่มีคุณสมบัติ");
  await expect(page.getByTestId("loc-summary")).toContainText("2 จาก 3 องค์ประกอบ");
  await expect(page.locator("main")).not.toContainText(/FTO cleared|cleared for launch/i);
});

test("the checklist and the filter work from the keyboard", async ({ page }) => {
  await open(page);
  const boxes = page.getByTestId("loc-checklist").getByRole("checkbox");
  await expect(boxes).toHaveCount(5);
  await boxes.first().focus();
  await page.keyboard.press("Space");
  await expect(boxes.first()).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(boxes.nth(1)).toBeFocused();

  const jump = page.getByTestId("loc-jump").nth(2);
  await jump.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#loc-3")).toBeFocused();
  expect(new URL(page.url()).hash).toBe(`#/drug/${DRUG}/locator`);

  const filter = page.getByTestId("loc-filter");
  await filter.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("loc-limitation")).toHaveCount(1);
});

for (const lang of ["en", "th"]) {
  for (const theme of ["light", "dark"]) {
    test(`no horizontal scroll at 390 px, ${lang} ${theme}`, async ({ page }, info) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, lang, theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      expect(await problems(page)).toEqual([]);
      if (theme === "light") await page.screenshot({ path: info.outputPath(`locator-390-${lang}.png`), fullPage: true });
    });

    test(`axe WCAG 2.2 AA, ${lang} ${theme}`, async ({ page }) => {
      await open(page, lang, theme);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const summary = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
      expect(summary, summary.join("\n")).toEqual([]);
    });
  }
}

for (const lang of ["en", "th"]) {
  for (const width of [390, 1280]) {
    test(`no overflow and no short heading lines at ${width} px, ${lang}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, lang);
      expect(await problems(page)).toEqual([]);
      expect(await shortHeadingLines(page)).toEqual([]);
    });
  }
}
