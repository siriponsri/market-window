import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.skip(process.env.MW_E2E_G3B !== "1", "Stage the registered G3B sidecar and three production views first.");
const dossier = "/#/drug/FICTIONAL%20SAMPLE%201";

test("market opens directly, displays unavailable source and restores after refresh", async ({ page }) => {
  await page.goto(`${dossier}/market`);
  await page.locator('details:has([data-testid="market-table"]) > summary').first().click();
  await expect(page.getByRole("row").filter({ hasText: /2025.Q2.*suppress/i }).first()).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: /2026.Q1.*(end|last|after)/i }).first()).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: /FIC-002|unallocated/i }).first()).toBeVisible();
  await expect(page.getByTestId("market-table").getByRole("row").filter({
    hasText: /2026.Q2.*(source unavailable|source not available)/i,
  }).first()).toBeVisible();
  await page.reload();
  await page.locator('details:has([data-testid="market-table"]) > summary').first().click();
  await expect(page.getByRole("row").filter({ hasText: /suppress/i }).first()).toBeVisible();
});

test("competitor route preserves strength, holder, manufacturer and trial scope", async ({ page }) => {
  await page.goto(dossier);
  const link = page.getByRole("link", { name: /competitor/i }).first();
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/competitor/);
  for (const marker of ["10 mg", "20 mg", "Fictional Meridian Pharma Ltd", "Fictional Delta Plant Ltd",
    "Fictional Cape Plant Ltd", "FIC-TRIAL-1"]) {
    await expect(page.getByText(marker, { exact: false }).first()).toBeVisible();
  }
  for (const [key, count] of Object.entries({
    presentations: 2, holder: 1, manufacturer: 2, lead: 1, applicant: 1, assignee: 1,
  })) await expect(page.getByTestId(`count-${key}`)).toHaveText(String(count));
  await page.goBack();
  await expect(page).toHaveURL(/FICTIONAL%20SAMPLE%201(?:\?.*)?$/);
});

test("regulatory exposes jurisdiction rows and a bilingual accessible table", async ({ page }) => {
  await page.goto(`${dossier}/regulatory`);
  const draft = page.getByRole("row").filter({ hasText: /draft/i }).first();
  await expect(draft).toContainText(/FDA/i);
  await expect(page.getByRole("row").filter({ hasText: /HSA/i }).first()).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: /Thai FDA|Thailand/i }).first()).toBeVisible();
  const citation = draft.getByRole("button").first();
  await citation.focus();
  await page.keyboard.press("Enter");
  const drawer = page.getByRole("complementary", { name: "Source" });
  await expect(drawer).toContainText("/regulatory/0");
  await expect(drawer.getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(citation).toBeFocused();

  await page.getByRole("button", { name: "ไทย" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "th");
  await expect(page.getByRole("table").first()).toBeVisible();
  const report = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(report.violations).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.locator("html").evaluate(root => root.scrollWidth - root.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
