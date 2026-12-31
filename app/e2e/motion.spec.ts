import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (!route.request().isNavigationRequest()) return route.continue();

    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: {
        ...response.headers(),
        "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; form-action 'none'",
      },
    });
  });
});

test("search and route motion use CSS under strict CSP and keep the main node", async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      if (event.effectiveDirective.startsWith("style-src")) document.documentElement.dataset.styleViolation = event.effectiveDirective;
    });
  });
  await page.goto("/");
  const main = page.locator("#main");
  const originalMain = await main.elementHandle();
  const routeTrace = await page.locator(".route-trace").elementHandle();
  const search = page.locator("#home-q");
  await search.fill("sample 3");
  const match = page.locator("#home-results .match-list a").first();
  await expect(match).toBeVisible();
  expect(await match.evaluate((node) => getComputedStyle(node, "::before").animationName)).toBe("mw-match-light");
  await search.press("Enter");
  await expect(page).toHaveURL(/#\/drug\//);
  await expect(main.getByRole("heading", { level: 1 })).toContainText(/sample 3/i);
  expect(await originalMain!.evaluate((node) => node.isConnected)).toBe(true);
  expect(await routeTrace!.evaluate((node) => node.isConnected)).toBe(false);

  const destinationTrace = await page.locator(".route-trace").elementHandle();
  await page.getByTestId("target-input").fill("2099-03-01");
  await expect(page).toHaveURL(/target=2099-03-01/);
  expect(await destinationTrace!.evaluate((node) => node.isConnected)).toBe(true);
  expect(await page.locator("html").getAttribute("data-style-violation")).toBeNull();
});

test("direct links honor reduced motion and keep route effects out of print", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#/monitor");
  await expect(page.getByTestId("monitor-page").getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".route-trace")).toBeHidden();
  await expect(page.locator(".monitor-header")).toHaveCSS("animation-name", "none");

  await page.goto("/");
  await expect(page.locator("#home-q")).toBeVisible();
  await expect(page.locator(".home-band img.band-motif")).toHaveCSS("animation-name", "none");
  await page.locator("#home-q").fill("sample 3");
  const match = page.locator("#home-results .match-list a").first();
  await expect(match).toBeVisible();
  expect(await match.evaluate((node) => getComputedStyle(node, "::before").animationName)).toBe("none");

  await page.emulateMedia({ media: "print", reducedMotion: "no-preference" });
  await expect(page.locator(".route-trace")).toBeHidden();
  await expect(page.locator(".band-motif")).toBeHidden();
});

test("an evidence drawer accepts keyboard focus during its entrance and returns it on Escape", async ({ page }) => {
  await page.goto("/#/drug/" + encodeURIComponent("FICTIONAL SAMPLE 1"));
  const cite = page.getByRole("button", { name: "Source 3" }).first();
  await cite.focus();
  await page.keyboard.press("Enter");
  const drawer = page.locator("aside.drawer");
  await expect(drawer.getByRole("button", { name: "Close" })).toBeFocused();
  await expect(drawer.locator("header")).toHaveCSS("animation-name", "mw-drawer-tone");
  await page.keyboard.press("Escape");
  await expect(cite).toBeFocused();
  await expect(drawer).toHaveAttribute("inert", "");
});

for (const width of [1920, 1366, 390]) {
  test(`home motion preserves the search geometry at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto("/");
    const search = page.locator("#home-q");
    await expect(search).toBeVisible();
    await page.getByRole("button", { name: "ไทย", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "th");
    await page.evaluate(() => document.fonts.ready);

    const motif = page.locator(".band-motif");
    await motif.evaluate((svg) => {
      for (const animation of svg.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = 470;
      }
    });
    const during = await search.boundingBox();
    await page.screenshot({ path: testInfo.outputPath("thai-motion.png") });
    await motif.evaluate((svg) => {
      for (const animation of svg.getAnimations({ subtree: true })) animation.finish();
    });
    expect(await search.boundingBox()).toEqual(during);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.screenshot({ path: testInfo.outputPath("thai-settled.png") });
  });
}
