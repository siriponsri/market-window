import { expect, test } from "@playwright/test";

test.skip(process.env.MW_E2E_FULL !== "1", "Needs the real pack.");
const open = (id: string, module: string, lang = "en") => `/?lang=${lang}#/drug/${encodeURIComponent(id)}/${module}`;

test("a drug with only Thai prices shows them with the Gazette page", async ({ page }) => {
  await page.goto(open("U:18D0SL7309", "market"));
  const prices = page.getByTestId("market-thai-prices");
  await expect(prices.locator("tbody tr")).toHaveCount(1);
  await expect(prices.locator("tbody tr")).toContainText(/Chlorambucil.*13\.70/s);
  await expect(prices).toContainText("16 Nov 2026");
  await expect(prices).toContainText("does not show sales, demand");
  await expect(page.getByTestId("market-empty")).toHaveCount(0);
  await expect(prices).toContainText("1 tablet");
  const other = page.getByTestId("market-forecast-other");
  await expect(page.getByTestId("fc-panel")).toHaveCount(0);
  await other.locator("summary").first().click();
  await expect(other).toContainText("not this drug");
  await expect(page.getByTestId("fc-panel")).toBeVisible();
  await prices.getByRole("button").click();
  await expect(page.getByRole("complementary", { name: "Source" })).toContainText(/PDF page \d+/);
});

test("a listed medicine shows its list and does not claim a registration", async ({ page }) => {
  await page.goto(open("U:18D0SL7309", "regulatory"));
  const row = page.locator('tr[data-row^="nlem:"]');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("National List of Essential Medicines");
  await expect(row).toContainText("Basic list (b)");
  await expect(row).toContainText("does not prove a Thai registration");
});

test("both pages fit a phone in Thai", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  await page.goto(open("U:DKO1W9H7M1", "market", "th"));
  await expect(page.getByTestId("market-thai-prices").locator("tbody tr")).toHaveCount(2);
  await expect(page.getByTestId("market-thai-prices")).toContainText("ราคากลางยาภาครัฐของไทย");
  const source = page.getByTestId("market-thai-prices").getByRole("button").first();
  await source.scrollIntoViewIfNeeded();
  await expect(source).toBeInViewport({ ratio: 1 });
  expect(await fits()).toBe(true);
  await page.goto(open("U:DKO1W9H7M1", "regulatory", "th"));
  await expect(page.locator('tr[data-row^="nlem:"]').first()).toContainText("บัญชียาทางเลือก (s)");
  expect(await fits()).toBe(true);
});
