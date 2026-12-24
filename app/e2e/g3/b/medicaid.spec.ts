import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.skip(process.env.MW_E2E_FULL !== "1", "Needs the real pack.");
const open = (id: string, lang = "en") => `/?lang=${lang}#/drug/${encodeURIComponent(id)}/market`;

async function readable(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // Scrolled, the sticky top bar can cover part of a button.
  await page.evaluate(() => window.scrollTo(0, 0));
  const report = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(report.violations.map(({ id, nodes }) => [id, nodes[0].target])).toEqual([]);
}

for (const lang of ["en", "th"]) for (const width of [1440, 390]) {
  test(`${lang} ${width}: Medicaid totals state their scope and fit their columns`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(open("U:53AXN4NNHX", lang));
    const note = page.getByTestId("market-national-note");
    await expect(note.first()).toContainText(lang === "en" ? "not the whole US market" : "Medicaid");
    await readable(page);
    await page.getByRole("tab", { name: lang === "en" ? /reimbursement/ : /ยอดเบิกจ่าย/ }).click();
    const chart = page.locator("svg.chart:visible");
    await expect(chart).toHaveCount(1);
    await expect(chart).toContainText(lang === "en" ? "Unit: million" : "หน่วย: ล้าน");
    // No value label may run into its neighbour.
    const boxes = await chart.locator("text.vl").evaluateAll((all) => all.map((el) => {
      const box = el.getBoundingClientRect();
      return [box.left, box.right];
    }));
    expect(boxes).toHaveLength(17);
    for (let i = 1; i < boxes.length; i++) expect(boxes[i][0]).toBeGreaterThan(boxes[i - 1][1]);
    await expect(page.getByTestId("coverage-by-source")).not.toContainText(/th-median-price|th-essential-medicines|: cms|, cms|wdi/);
  });
}
