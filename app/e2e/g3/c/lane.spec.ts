import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const dossier = "/#/drug/U%3AU188XYD42P";
const notice = "Decision support only. Qualified counsel determines freedom to operate.";

test.describe("lane C dossier routes", () => {
  test.skip(process.env.MW_E2E_G3C !== "1", "Requires the admitted lane C pack and G3C UI.");

  test("opens the Scientific dossier directly, navigates Patent and preserves the route on reload", async ({ page }) => {
    await page.goto(dossier + "/scientific");
    await expect(page.getByRole("main")).toContainText(/moxifloxacin hydrochloride/i);
    await expect(page.getByRole("main")).toContainText(/400\s*mg/i);
    await expect(page.getByRole("main")).toContainText(/0\.5\s*%/);
    await expect(page.getByRole("link", { name: /^Patent$/ })).toBeVisible();
    await page.getByRole("link", { name: /^Patent$/ }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/patent$/);
    await expect(page.getByRole("main")).toContainText(/US\s*6[\s,]*716[\s,]*830\s*B2/i);
    await page.reload();
    await expect(page.getByRole("main")).toContainText(/US\s*6[\s,]*716[\s,]*830\s*B2/i);
    await page.goBack();
    await expect(page).toHaveURL(/\/scientific$/);
  });

  test("keeps the FTO referral as decision support and fits a narrow viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(dossier + "/fto");
    await expect(page.getByRole("main").getByText(notice, { exact: false }).first()).toBeVisible();
    await expect(page.getByRole("main")).toContainText("Patent analyst");
    await expect(page.getByRole("main")).toContainText(/parent/i);
    const documentWidth = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth,
    }));
    expect(documentWidth.content).toBeLessThanOrEqual(documentWidth.viewport + 1);
    const ax = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(ax.violations).toEqual([]);
  });
});
