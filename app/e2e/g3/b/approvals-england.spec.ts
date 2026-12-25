import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.skip(process.env.MW_E2E_FULL !== "1", "Needs the real pack.");
const open = (view: string, lang: string) => `/?lang=${lang}#/drug/${encodeURIComponent("U:53AXN4NNHX")}/${view}`;

async function readable(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // Scrolled, the sticky top bar can cover part of a button.
  await page.evaluate(() => window.scrollTo(0, 0));
  const report = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(report.violations.map(({ id, nodes }) => [id, nodes[0].target])).toEqual([]);
}

for (const lang of ["en", "th"]) for (const width of [1440, 390]) {
  test(`${lang} ${width}: England totals state their scope`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(open("market", lang));
    await page.getByRole("tab", { name: lang === "en" ? /^Community prescription items/ : /^จำนวนรายการยาที่จ่ายนอกโรงพยาบาล/ }).click();
    const note = page.getByTestId("market-england-note").locator("visible=true");
    await expect(note).toHaveCount(1);
    await expect(note).toContainText(lang === "en" ? "not as an official statistic" : "ไม่ใช่สถิติทางการ");
    await expect(page.locator("svg.chart:visible")).toHaveCount(1);
    await expect(page.getByTestId("coverage-by-source")).not.toContainText("nhsbsa-pca");
    await page.screenshot({ path: info.outputPath("market.png"), fullPage: true });
    await readable(page);
  });

  test(`${lang} ${width}: FDA approvals show number, date and letter`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(open("regulatory", lang));
    const main = page.locator("main");
    await expect(main).toContainText("NDA209637");
    await expect(main).toContainText(lang === "en" ? "First approved" : "อนุมัติครั้งแรก");
    await expect(main).toContainText(lang === "en" ? "Type 1 (new molecular entity), standard review" : "Type 1 (ตัวยาสำคัญใหม่), พิจารณาแบบปกติ");
    const letter = page.getByRole("link", { name: lang === "en" ? /^Approval letter/ : /^หนังสืออนุมัติ/ }).first();
    await expect(letter).toHaveAttribute("href", /^https:\/\/www\.accessdata\.fda\.gov\/.+\.pdf$/i);
    await page.screenshot({ path: info.outputPath("regulatory.png"), fullPage: true });
    await readable(page);
  });
}
