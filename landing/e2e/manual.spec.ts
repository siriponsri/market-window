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
  await expect(page.locator(".manual-try")).toHaveCount(9);
  await expect(page.locator(".manual-try").first()).toHaveAttribute("href", "/app/");
});

test("keyboard hotspots, play, pause, next, previous and scroll progress", async ({ page }) => {
  await page.clock.install();
  await open(page, "en");
  // Every badge is available while the picture is at rest; a focused point shows only its own.
  const step = page.locator("#step-2");
  const hotspot = step.locator('.manual-hotspot[data-point="1"]');
  await hotspot.focus();
  await page.keyboard.press("Enter");
  await expect(hotspot).toHaveAttribute("aria-pressed", "true");
  await expect(step.locator('.is-current .manual-hotspot[aria-pressed="false"]').first()).toBeHidden();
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
  await expect(step.locator(".manual-scene.is-current .manual-camera")).toHaveCSS("transform", "none");
  await expect(step.locator(".manual-points button").nth(1)).toHaveAttribute("aria-pressed", "true");
});

test("static Thai guide works with JavaScript disabled", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto("/manual/");
  await expect(page.locator("html")).toHaveAttribute("lang", "th");
  await expect(page.locator(".manual-step")).toHaveCount(9);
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
      expect(loaded).toBe(9);
      const tops = await page.locator(".manual-rail li").evaluateAll(items => new Set(items.map(item => Math.round(item.getBoundingClientRect().top))).size);
      expect(tops, "the step rail stays on one row").toBe(1);
      await page.screenshot({ path: info.outputPath(`manual-${lang}-${width}.png`), fullPage: true });
    });
  }
}


test("guided playback shows recorded app states and a pointer", async ({ page }) => {
  await page.clock.install();
  await open(page, "en");
  const step = page.locator("#step-1");
  const scene = step.locator(".is-current");
  await expect(scene).toHaveAttribute("data-scene", "search-empty");
  await step.getByRole("button", { name: "Play", exact: true }).click();
  await page.clock.fastForward(800);
  await expect(scene).toHaveAttribute("data-scene", "search-partial");
  await page.clock.fastForward(800);
  await expect(scene).toHaveAttribute("data-scene", "search");
  await expect(step.locator(".manual-pointer")).toBeVisible();
  await step.locator(".manual-stage").focus();
  await page.keyboard.press("ArrowRight");
  await expect(step.locator(".manual-count")).toHaveText("2 / 3");
  await expect(step.getByRole("button", { name: "Play", exact: true })).toBeVisible();
});

test("playing a second step pauses the first", async ({ page }) => {
  await open(page, "en");
  await page.locator("#step-1").evaluate(el => el.scrollIntoView({ behavior: "instant" }));
  await page.locator('#step-1 [data-action="play"]').click();
  await expect(page.locator('#step-1 [data-action="play"]')).toHaveAttribute("aria-label", "Pause");
  await page.locator('#step-2 [data-action="play"]').dispatchEvent("click");
  await expect(page.locator('#step-1 [data-action="play"]')).toHaveAttribute("aria-label", "Play");
  await expect(page.locator('#step-2 [data-action="play"]')).toHaveAttribute("aria-label", "Pause");
});

for (const lang of ["th", "en"]) {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    test("every target fits at " + width + "px in " + lang, async ({ page }, info) => {
      await page.setViewportSize({ width, height });
      await open(page, lang);
      await page.screenshot({ path: info.outputPath("opening.png") });
      for (const step of await page.locator(".manual-step").all()) {
        await step.evaluate(el => el.scrollIntoView({ behavior: "instant" }));
        const frame = step.locator(".manual-visual");
        if (width === 1440) expect((await frame.boundingBox())!.width).toBeGreaterThanOrEqual(880);
        else expect((await frame.boundingBox())!.height).toBeLessThanOrEqual(height * 0.52 + 1);
        const notes = await step.locator(".manual-points button").all();
        for (const [index, note] of notes.entries()) {
          await note.evaluate(el => (el as HTMLButtonElement).click());
          await expect.poll(async () => (await note.boundingBox())!.y + (await note.boundingBox())!.height, {
            message: await note.innerText(),
          }).toBeLessThanOrEqual(height + 1);
          const scene = frame.locator(".is-current");
          const badge = scene.locator('.manual-hotspot[aria-pressed="true"]');
          await expect(badge, await note.innerText()).toHaveCount(1);
          await expect.poll(async () => badge.evaluate(el => {
            const marker = el as HTMLButtonElement;
            const scene = marker.closest(".manual-scene")!;
            const camera = scene.querySelector(".manual-camera")!.getBoundingClientRect();
            const frame = scene.getBoundingClientRect();
            const mobile = matchMedia("(max-width: 620px)").matches && scene.querySelector("source");
            const [x, y, w, h] = (mobile ? marker.dataset.phoneBox! : marker.dataset.box!).split(",").map(Number);
            const target = {
              left: camera.left + camera.width * x / 100,
              top: camera.top + camera.height * y / 100,
              right: camera.left + camera.width * (x + w) / 100,
              bottom: camera.top + camera.height * (y + h) / 100,
            };
            const badge = marker.getBoundingClientRect();
            const glow = scene.querySelector(".manual-spotlight")!.getBoundingClientRect();
            return {
              visible: getComputedStyle(marker).visibility === "visible",
              outlined: Math.abs(glow.left - target.left + 5) <= 2 && Math.abs(glow.top - target.top + 5) <= 2 &&
                Math.abs(glow.right - target.right - 5) <= 2 && Math.abs(glow.bottom - target.bottom - 5) <= 2,
              measured: w > 0 && h > 0,
              inside: target.left >= frame.left - 1 && target.top >= frame.top - 1 &&
                target.right <= frame.right + 1 && target.bottom <= frame.bottom + 1,
              separate: badge.right <= target.left + 1 || badge.left >= target.right - 1 ||
                badge.bottom <= target.top + 1 || badge.top >= target.bottom - 1,
            };
          }), { message: await note.innerText() }).toEqual({ visible: true, outlined: true, measured: true, inside: true, separate: true });
          if (index === Math.floor(notes.length / 2)) {
            await scene.locator("img").evaluate(async img => {
              (img as HTMLImageElement).loading = "eager";
              await (img as HTMLImageElement).decode();
            });
            await page.waitForTimeout(650);
            await page.screenshot({ path: info.outputPath((await step.getAttribute("id")) + ".png") });
          }
        }
      }
    });
  }
}
