import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const dossier = "/#/drug/U%3AU188XYD42P";
const notice = "Decision support only. Qualified counsel determines freedom to operate.";

test.describe("lane C dossier routes", () => {
  test.skip(process.env.MW_E2E_G3C !== "1", "Requires the admitted lane C pack and G3C UI.");

  test("opens the Scientific dossier directly, navigates Patent and preserves the route on reload", async ({ page }) => {
    const modules = page.getByRole("complementary", { name: "Dossier modules" });
    await page.goto(dossier + "/scientific");
    await expect(page.getByRole("main")).toContainText(/moxifloxacin hydrochloride/i);
    await expect(page.getByRole("main")).toContainText(/400\s*mg/i);
    await expect(page.getByRole("main")).toContainText(/0\.5\s*%/);
    await expect(modules.getByRole("link", { name: /^Patent$/ })).toBeVisible();
    await modules.getByRole("link", { name: /^Patent$/ }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/patent$/);
    await expect(page.getByRole("main")).toContainText(/US\s*6[\s,]*716[\s,]*830\s*B2/i);
    await page.reload();
    await expect(page.getByRole("main")).toContainText(/US\s*6[\s,]*716[\s,]*830\s*B2/i);
    await page.goBack();
    await expect(page).toHaveURL(/\/scientific$/);
  });

  test("shows no fictional row with the real pack", async ({ page }) => {
    test.skip(process.env.MW_E2E_FULL !== "1", "The sample pack keeps its fictional rows");
    for (const module of ["scientific", "patent"]) {
      await page.goto(`${dossier}/${module}`);
      await expect(page.getByTestId(`${module}-facts`)).toBeVisible();
      await expect(page.getByRole("main")).not.toContainText(/fictional|synthetic|fixture|2030/i);
    }
  });

  test("keeps the FTO referral as decision support and fits a narrow viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/#/drug/U%3A53AXN4NNHX/fto");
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
