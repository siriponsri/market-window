import { expect, type Page } from "@playwright/test";

export const fixtureDrug = "FICTIONAL SAMPLE 1";
export const baseDrug = process.env.MW_E2E_FULL === "1" ? "AIR POLYMER TYPE A" : fixtureDrug;
export const languages = ["en", "th"] as const;
export const themes = ["light", "dark"] as const;
export const sizes = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];
export const redLines = /legal clearance|FTO cleared|validated|Thai national demand/i;

export function url(drug = baseDrug, fixture?: "current" | "stale", lang = "en", theme = "light") {
  return `/?lang=${lang}&theme=${theme}#/drug/${encodeURIComponent(drug)}/research${fixture ? `?fixture=${fixture}` : ""}`;
}

export async function openPane(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByTestId("rp-audit")).toBeVisible({ timeout: 12_000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([document.fonts.load('16px "Source Sans 3"', "Aa"), document.fonts.load('16px "Noto Sans Thai"', "ก")]);
  });
}

export function card(page: Page, id: string) {
  return page.getByTestId("rp-item").filter({ has: page.getByText(id, { exact: true }) });
}

export function auditRow(page: Page, id: string) {
  return page.getByTestId("rp-audit-row").filter({ has: page.getByText(id, { exact: true }) });
}

export async function value(page: Page, id: string, expected: string) {
  await expect.soft(card(page, id).getByTestId("rp-value"), id).toHaveText(expected, { timeout: 1200 });
  await expect.soft(auditRow(page, id).getByTestId("rp-value"), id).toHaveText(expected, { timeout: 1200 });
}

export async function withheld(page: Page, id: string, reason: string | RegExp) {
  const item = card(page, id);
  const row = auditRow(page, id);
  await expect.soft(item.getByTestId("rp-value"), id).toHaveCount(0);
  await expect.soft(row.getByTestId("rp-value"), id).toHaveCount(0);
  await expect.soft(item.getByTestId("rp-withheld"), id).toContainText(reason);
  await expect.soft(row, id).toContainText(reason);
}
