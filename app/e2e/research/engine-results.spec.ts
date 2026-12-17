import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { problems } from "../overflow-check.ts";
import { openPane, url } from "./pane.ts";
import { shortHeadingLines } from "./layout.ts";

// Engine 2 measured results card in the research pane: FiNE official TEST, 932 claims, scored once on
// 10 December 2026. The numbers are fixed; the card must keep the honest limit visible.

const card = (page: import("@playwright/test").Page) => page.getByTestId("er-card");

test("shows the measured results, the external references and the honest limit (English)", async ({ page }) => {
  await openPane(page, url());
    await page.getByTestId("er-disclosure").locator("summary").click();
  await expect(card(page).getByRole("heading", { level: 2 })).toContainText("Engine 2 measured results");
  await expect(card(page)).toContainText("932 claims");
  await expect(card(page)).toContainText("10 Dec 2026");
  await expect(page.getByTestId("er-gain")).toContainText("20.54");
  await expect(page.getByTestId("er-gain")).toContainText("17.46");
  await expect(page.getByTestId("er-gain")).toContainText("+3.08");
  await expect(page.getByTestId("er-gain")).toContainText("2.38 to 3.77");
  const rows = page.getByTestId("er-row");
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toContainText("17.46");
  await expect(rows.nth(1)).toContainText("20.54");
  await expect(rows.nth(2)).toContainText("17.40");
  await expect(rows.nth(3)).toContainText("27.40");
  await expect(rows.nth(0)).toHaveAttribute("data-kind", "measured");
  await expect(rows.nth(1)).toHaveAttribute("data-kind", "measured");
  await expect(rows.nth(2)).toHaveAttribute("data-kind", "reference");
  await expect(rows.nth(3)).toHaveAttribute("data-kind", "reference");
  await expect(rows.nth(3)).toContainText("External reference");
  const limit = page.getByTestId("er-limit");
  await expect(limit).toContainText("Decision support only");
  await expect(limit).toContainText("not a freedom-to-operate opinion");
  await expect(limit).toContainText("397B system still scores higher");
  await expect(card(page).getByRole("link", { name: /FiNE-Patents/ })).toHaveAttribute("href", /github\.com\/boschresearch\/fine-patents/);
  await expect(card(page)).not.toContainText(/FTO cleared|cleared for launch|beats the 397B/i);
});

test("explains the result in plain Thai first, with the same numbers", async ({ page }) => {
  await openPane(page, url(undefined, undefined, "th"));
    await page.getByTestId("er-disclosure").locator("summary").click();
  await expect(card(page).getByRole("heading", { level: 2 })).toContainText("ผลการวัดของ Engine 2");
  await expect(page.getByTestId("er-plain")).toContainText("F1 ระดับข้อถือสิทธิแบบเข้มงวด");
  await expect(page.getByTestId("er-gain")).toContainText("20.54");
  await expect(page.getByTestId("er-gain")).toContainText("3.08");
  await expect(page.getByTestId("er-limit")).toContainText("ไม่ใช่ความเห็นเรื่องเสรีภาพในการดำเนินการ");
  await expect.poll(async () => (await page.getByTestId("er-limit").innerText()).replaceAll("\u2060", ""))
    .toContain("ระบบขนาด 397B ที่เผยแพร่ยังได้คะแนนสูงกว่า");
  await expect(page.getByTestId("er-row").nth(3)).toContainText("อ้างอิงจากภายนอก");
});

for (const lang of ["en", "th"] as const) {
  test(`no horizontal scroll and no short heading or label lines at 390 px, ${lang}`, async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPane(page, url(undefined, undefined, lang));
    await page.getByTestId("er-disclosure").locator("summary").click();
    await page.screenshot({ path: info.outputPath(`engine-results-first-view-390-${lang}.png`) });
    await card(page).screenshot({ path: info.outputPath(`engine-results-390-${lang}.png`) });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect(await problems(page)).toEqual([]);
    expect(await shortHeadingLines(page, '[data-testid="er-card"] h2, [data-testid="er-card"] .er-name, [data-testid="er-card"] .er-tag')).toEqual([]);
  });

  for (const theme of ["light", "dark"] as const) {
    test(`axe WCAG 2.2 AA with the card, ${lang} ${theme}`, async ({ page }) => {
      await openPane(page, url(undefined, undefined, lang, theme));
    await page.getByTestId("er-disclosure").locator("summary").click();
      const results = await new AxeBuilder({ page }).include('[data-testid="er-card"]').withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const summary = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
      expect(summary, summary.join("\n")).toEqual([]);
    });
  }
}
