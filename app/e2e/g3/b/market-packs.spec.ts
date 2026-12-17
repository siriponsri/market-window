import { expect, test } from "@playwright/test";

test.skip(process.env.MW_E2E_G3B !== "1", "Requires the lane B stage");
const url = "/#/drug/FICTIONAL%20SAMPLE%201/market";

test("pack table, keyboard selection, URL state and print", async ({ page }) => {
  await page.goto(url);
  const table = page.getByTestId("market-packs-table");
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Latest observed value" })).toHaveCSS("text-align", "right");
  await expect(table.getByRole("columnheader", { name: /forecast median/i })).toHaveCount(0);
  const tabs = page.getByRole("tab");
  const panels = page.getByTestId("market-panel");
  expect(await tabs.count()).toBeGreaterThan(1);
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  await expect(panels.first()).toBeVisible();
  await expect(panels.nth(1)).toBeHidden();
  const control = await tabs.nth(1).getAttribute("aria-controls");
  await expect(panels.nth(1)).toHaveAttribute("id", control!);
  await tabs.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(tabs.first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(tabs.last()).toBeFocused();
  await page.keyboard.press("Home");
  await expect(tabs.first()).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(panels.nth(1)).toBeVisible();
  await expect(panels.first()).toBeHidden();
  await expect(page).toHaveURL(/pack=/);
  const selectedUrl = page.url();
  await page.reload();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(page).toHaveURL(selectedUrl);
  await page.emulateMedia({ media: "print" });
  for (let i = 0; i < await panels.count(); i++) await expect(panels.nth(i)).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await expect(panels.first()).toBeHidden();
});

test("direct pack link selects the second pack", async ({ page }) => {
  await page.goto(url);
  const tabs = page.getByTestId("market-pack-tab");
  await tabs.nth(1).click();
  const deepLink = page.url();
  expect(deepLink).toContain("?pack=");
  await page.goto(url);
  await page.goto(deepLink);
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("market-panel").nth(1)).toBeVisible();
});

test("rail navigation and Back retain pack and overview history state", async ({ page }) => {
  await page.goto(url);
  await page.evaluate(() => history.replaceState({ ...history.state, ovReturn: "return-marker", ovFrom: "from-marker" }, "", location.href));
  const tabs = page.getByTestId("market-pack-tab");
  await tabs.nth(1).click();
  const selectedUrl = page.url();
  expect(selectedUrl).toContain("?pack=");
  expect(await page.evaluate(() => ({ ovReturn: history.state.ovReturn, ovFrom: history.state.ovFrom }))).toEqual({ ovReturn: "return-marker", ovFrom: "from-marker" });
  await page.getByRole("link", { name: /overview/i }).first().click();
  await page.goBack();
  await expect(page).toHaveURL(selectedUrl);
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  expect(await page.evaluate(() => ({ ovReturn: history.state.ovReturn, ovFrom: history.state.ovFrom }))).toEqual({ ovReturn: "return-marker", ovFrom: "from-marker" });
});
