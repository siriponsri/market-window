import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const normalize = (text: string) => text.replace(/[\u200b\u2060]/g, "").replaceAll("\u00a0", " ");
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
type AxePage = ConstructorParameters<typeof AxeBuilder>[0]["page"];

async function open(page: Page, lang = "th") {
  await page.goto(`/manual/?lang=${lang}`);
  await expect(page.locator("#manual-root")).toHaveClass("manual-ready");
  await page.evaluate(() => document.fonts.ready);
}

test("starts in Thai, remembers English, and reaches the real app", async ({ page }) => {
  await page.goto("/manual/");
  await expect(page.locator("html")).toHaveAttribute("lang", "th");
  expect(normalize(await page.locator("h1").innerText())).toBe("คู่มือ Market Window");
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Market Window manual");
  await page.goto("/manual/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".manual-try")).toHaveCount(7);
  await expect(page.locator(".manual-try").first()).toHaveAttribute("href", "/app/");
});

test("keyboard hotspots, play, pause, next, previous and scroll progress", async ({ page }) => {
  await page.clock.install();
  await open(page, "en");
  const step = page.locator("#step-1");
  const hotspot = step.locator('.manual-hotspot[data-point="1"]');
  await hotspot.focus();
  await page.keyboard.press("Enter");
  await expect(hotspot).toHaveAttribute("aria-pressed", "true");
  await expect(step.locator(".manual-points button").nth(1)).toHaveAttribute("aria-pressed", "true");
  await step.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(step.locator(".manual-points button").first()).toHaveAttribute("aria-pressed", "true");
  await step.getByRole("button", { name: "Play", exact: true }).click();
  await page.clock.fastForward(4300);
  await expect(step.locator(".manual-points button").nth(1)).toHaveAttribute("aria-pressed", "true");
  await step.getByRole("button", { name: "Pause", exact: true }).click();
  await page.clock.fastForward(5000);
  await expect(step.locator(".manual-points button").nth(1)).toHaveAttribute("aria-pressed", "true");
  await step.getByRole("button", { name: "Next", exact: true }).click();
  await expect(step.locator(".manual-points button").nth(2)).toHaveAttribute("aria-pressed", "true");
  await page.locator('.manual-rail a[href="#step-3"]').click();
  await expect(page).toHaveURL(/#step-3$/);
  await page.locator("#step-4").evaluate(el => el.scrollIntoView({ behavior: "instant" }));
  await expect(page.locator('.manual-rail a[href="#step-4"]')).toHaveAttribute("aria-current", "step");
});

test("reduced motion keeps the selected explanation available", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const step = page.locator("#step-1");
  await step.locator(".manual-points button").nth(1).click();
  await expect(step.locator(".manual-scene:visible .manual-camera")).toHaveCSS("transform", "none");
  await expect(step.locator(".manual-points button").nth(1)).toHaveAttribute("aria-pressed", "true");
});

test("static Thai guide works with JavaScript disabled", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto("/manual/");
  await expect(page.locator("html")).toHaveAttribute("lang", "th");
  await expect(page.locator(".manual-step")).toHaveCount(7);
  await expect(page.locator("#step-1 img").first()).toBeVisible();
  await expect(page.locator(".manual-scene figcaption").first()).toBeVisible();
  await expect(page.locator(".manual-controls").first()).toBeHidden();
  await page.close();
});

for (const lang of ["th", "en"]) {
  test(`WCAG 2.2 AA scan in ${lang}`, async ({ page }) => {
    await open(page, lang);
    const result = await new AxeBuilder({ page: page as unknown as AxePage }).withTags(tags).analyze();
    expect(result.violations.map(({ id, nodes }) => [id, nodes.map(node => node.target)])).toEqual([]);
  });
  for (const width of [1920, 1366, 390]) {
    test(`manual fits ${width}px in ${lang}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, lang);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const loaded = await page.locator(".manual-scene:visible img").evaluateAll(async images => {
        await Promise.all(images.map(img => {
          const shot = img as HTMLImageElement;
          shot.loading = "eager";
          return shot.decode();
        }));
        return images.length;
      });
      expect(loaded).toBe(7);
      await page.screenshot({ path: info.outputPath(`manual-${lang}-${width}.png`), fullPage: true });
    });
  }
}
