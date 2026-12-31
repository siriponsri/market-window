import { expect, test } from "@playwright/test";

// A long page in each pack, with the element that shows it has loaded.
const [drug, module, loaded] = process.env.MW_E2E_FULL === "1"
  ? ["U%3A53AXN4NNHX", "patent", "us-patents"]
  : ["FICTIONAL%20SAMPLE%201", "market", "market-awards"];

for (const width of [1280, 390]) {
  test(`${width}: a link opens the next page at the top, and Back and Forward return to the old positions`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const scroll = () => page.evaluate(() => Math.round(scrollY));
    const scrollTo = async (top: number) => {
      await page.evaluate((y) => new Promise((done) => {
        window.addEventListener("scroll", done, { once: true });
        window.scrollTo(0, y);
      }).then(() => {}), top);
      expect(await scroll()).toBe(top);
    };
    await page.goto(`/?lang=th#/drug/${drug}/${module}`);
    await expect(page.getByTestId(loaded)).toBeVisible();
    await scrollTo(700);
    await page.locator(`a[href="#/drug/${drug}/competitor"]`).first().evaluate((el: HTMLElement) => el.click());
    await expect(page).toHaveURL(/\/competitor$/);
    await expect(page.getByTestId(loaded)).toHaveCount(0);
    expect(await scroll()).toBe(0);
    await expect(page.locator("main table").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    await scrollTo(200);
    await page.goBack();
    await expect(page.getByTestId(loaded)).toBeVisible();
    await expect.poll(scroll).toBe(700);
    await page.goForward();
    await expect(page.getByTestId(loaded)).toHaveCount(0);
    await expect.poll(scroll).toBe(200);
  });
}
