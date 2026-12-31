import { expect, test } from "@playwright/test";

test.skip(process.env.MW_E2E_FULL !== "1", "Needs the real pack.");
const open = (id: string, lang = "en") => `/?lang=${lang}#/drug/${encodeURIComponent(id)}/competitor`;

test("a drug sold in the US and Singapore shows its products, applicant and source", async ({ page }) => {
  await page.goto(open("U:NDU3J18APO"));
  const table = page.getByTestId("competitor-presentations");
  await expect(table.locator("tbody tr")).toHaveCount(6);
  await expect(table.locator("tbody tr").filter({ hasText: "FDA" })).toHaveCount(3);
  await expect(table.locator("tbody tr").filter({ hasText: "HSA" })).toHaveCount(3);
  const us = table.locator("tbody tr").filter({ hasText: "NDA206316" }).first();
  await expect(us).toContainText(/SAVAYSA.*NDA206316.*Prescription.*8 Jan 2015/s);
  await expect(page.getByTestId("count-applicant")).toHaveText("1");
  await expect(page.getByTestId("competitor-roles").locator('tr[data-role="applicant"]')).toContainText("DAIICHI SANKYO INC");
  await expect(page.getByTestId("presentation-notes")).toContainText("does not prove that none exists");
  await us.getByRole("button").click();
  await expect(page.getByRole("complementary", { name: "Source" })).toContainText("products.txt line");
});

test("a long list opens with rows from each country and expands", async ({ page }) => {
  await page.goto(open("U:OYN3CCI6QE"));
  const rows = page.getByTestId("competitor-presentations").locator("tbody tr");
  await expect(rows).toHaveCount(12);
  await expect(rows.filter({ hasText: "HSA" })).toHaveCount(6);
  await expect(rows.filter({ hasText: "FDA" })).toHaveCount(6);
  const toggle = page.getByTestId("presentations-toggle");
  await toggle.click();
  await expect(rows).toHaveCount(66);
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await toggle.click();
  await expect(rows).toHaveCount(12);
});

test("each company appears once per role, as the counts say", async ({ page }) => {
  await page.goto(open("U:08W5N2C97Q"));
  const roles = page.getByTestId("competitor-roles").locator("tbody tr");
  await expect(roles).toHaveCount(3);
  for (const role of ["applicant", "holder", "manufacturer"]) {
    await expect(page.getByTestId(`count-${role}`)).toHaveText(String(await roles.and(page.locator(`[data-role="${role}"]`)).count()));
  }
});

test("an old approval and a discontinued product say so in Thai", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(open("IOPANOIC ACID", "th"));
  const row = page.getByTestId("competitor-presentations").locator("tbody tr").first();
  await expect(row).toContainText("ก่อนปี 2525");
  await expect(row).toContainText("เลิกจำหน่าย");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
