import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.skip(process.env.MW_E2E_FULL !== "1", "Needs the real pack.");
const open = (id: string, lang = "en") => `/?lang=${lang}#/drug/${encodeURIComponent(id)}/scientific`;

async function readable(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // Scrolled, the sticky top bar can cover part of a button.
  await page.evaluate(() => window.scrollTo(0, 0));
  const report = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(report.violations.map(({ id, nodes }) => [id, nodes[0].target])).toEqual([]);
}

for (const lang of ["en", "th"]) for (const width of [1440, 390]) {
  test(`${lang} ${width}: prepared studies show counts, dates, records and sources`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(open("U:53AXN4NNHX", lang));
    await expect(page.locator('[data-fact="be"]')).toHaveText("13");
    await expect(page.locator('[data-fact="phase3"]')).toHaveText("151");
    await expect(page.getByTestId("registry-processed")).toContainText(lang === "en" ? "22 Dec 2026" : "22 ธ.ค. 2569");
    await expect(page.getByTestId("mechanisms").locator("tbody tr")).toHaveCount(1);
    const groups = page.getByTestId("registered-studies").locator("[data-group]");
    await expect(groups).toHaveCount(2);
    const tables = page.getByTestId("study-table");
    await expect(tables).toHaveCount(2);
    await expect(tables.nth(0).locator("tbody tr")).toHaveCount(5);
    await expect(tables.nth(1).locator("tbody tr")).toHaveCount(3);
    await expect(tables.nth(0).locator("tbody tr").first().getByRole("link")).toHaveAttribute(
      "href", "https://clinicaltrials.gov/study/NCT05689099");
    await expect(page.getByTestId("assay-table")).toHaveCount(0);
    await readable(page);
    await tables.nth(0).locator("tbody tr").first().getByRole("button").click();
    await expect(page.getByTestId("g3c-drawer")).toContainText("ClinicalTrials.gov");
  });
}

test("a drug with studies only claims no molecule", async ({ page }) => {
  await page.goto(open("U:07HQ1TJ4JE"));
  await expect(page.getByTestId("registered-studies")).toBeVisible();
  await expect(page.getByTestId("mechanisms")).toHaveCount(0);
  await expect(page.getByTestId("identity-group")).toHaveCount(0);
});

test("a molecule without a mechanism or a study says so", async ({ page }) => {
  await page.goto(open("U:2PU6O23V1G"));
  await expect(page.getByTestId("mechanisms")).toContainText("ChEMBL records no mechanism of action for this molecule.");
  await expect(page.getByTestId("trials-empty")).toBeVisible();
  await expect(page.getByTestId("registered-studies")).toHaveCount(0);
});
