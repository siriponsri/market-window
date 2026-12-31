import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { APP_ROUTE } from "../src/lib/routes";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const ENTRY_LABEL = { th: "เข้าใช้งานโปรแกรม", en: "Open app" } as const;

// The installed axe plugin resolves a second playwright-core copy; bridge its Page type
// to the test runner's Page. Both are the same runtime object, so no cast is needed at run time.
type AxePage = ConstructorParameters<typeof AxeBuilder>[0]["page"];

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("load");
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  });
}

async function axeViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page: page as unknown as AxePage }).withTags(AXE_TAGS).analyze();
  return results.violations.map((v) => `${v.id} (${v.impact ?? "n/a"}): ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
}

/** Links that leave the landing page, in DOM order. In-page anchors, the evidence document and the manual are excluded. */
async function entryHrefs(page: Page): Promise<string[]> {
  return page.locator("a[href]").evaluateAll((els, appRoute) =>
    els
      .map((el) => el.getAttribute("href") ?? "")
      .filter((href) => !href.startsWith("#") && !href.startsWith("https://") && href !== "/manual/" && href !== "/app/#/drug/U%3A53AXN4NNHX/" && !href.startsWith(appRoute + "#/live/")), APP_ROUTE,
  );
}

test.describe("landing page", () => {
  test("starts the hero reveal when the first-entry tour closes", async ({ page }) => {
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        document.documentElement.setAttribute("data-mw-tour-active", "");
      }, { once: true });
    });
    await page.goto("/");
    const root = page.locator("html");
    const ribbon = page.locator(".scene-svg .ink-chart").first();
    await expect(root).toHaveAttribute("data-mw-tour-active", "");
    await expect(root).not.toHaveClass(/hero-intro/);
    await expect(ribbon).toHaveCSS("animation-name", "none");
    await root.evaluate((el) => el.removeAttribute("data-mw-tour-active"));
    await expect(root).toHaveClass(/hero-intro/);
    await expect(ribbon).toHaveCSS("animation-name", "annotate");
    const lines = page.locator(".hero-title .line");
    await expect(lines.first()).toHaveCSS("animation-name", "headline-in");
    await expect(lines.last()).toHaveCSS("animation-delay", "0.19s");
  });

  test("starts in English, persists Thai, and honors an explicit language", async ({ page }) => {
    await page.goto("/");
    await settle(page);

    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Will demand hold");
    await page.getByRole("button", { name: "ไทย", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "th");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "th");
    expect(await page.evaluate(() => localStorage.getItem("mw-lang"))).toBe("th");
    // Hidden joiners and zero-width spaces only steer line breaks; compare the words.
    const heading = await page.locator("h1").evaluate((el) => (el.textContent ?? "").replace(/[​⁠]/g, ""));
    expect(heading).toContain("ตลาดยังรออยู่ไหม");
    expect(heading).toContain("เมื่อยาของคุณพร้อมขาย");
    await expect(page.locator("#drug-q")).toBeVisible();
    expect(await page.locator("#proof-title").evaluate((el) => (el.textContent ?? "").replace(/[​⁠]/g, ""))).toBe("ถามแชตบอทไม่พอ");
    await expect(page.locator("#product")).toHaveAttribute("aria-labelledby", "tour-title");
    // Owner amendment: every entry link goes straight to the app, with no intermediate step.
    await expect(await entryHrefs(page)).toEqual([APP_ROUTE, APP_ROUTE, APP_ROUTE]);
    await expect(page.locator(".hero .text-link")).toContainText(ENTRY_LABEL.th);
    await expect(page.locator("#close .btn-coral")).toContainText(ENTRY_LABEL.th);
    await expect(page.locator(".footer-links").getByRole("link", { name: ENTRY_LABEL.th })).toHaveAttribute("href", APP_ROUTE);

    const toggle = page.locator(".lang-toggle");
    await expect(toggle.getByRole("button", { name: "ไทย", exact: true })).toHaveAttribute("aria-pressed", "true");

    await page.goto("/?lang=en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toContainText("Will demand hold");
    await expect(page.locator("h1")).toContainText("until launch?");
    await expect(page.locator("#tour-title")).toHaveText("One drug, three questions to answer before you invest");
    await expect(page.locator("#close-title")).toContainText("see the market first");
    await expect(toggle.getByRole("button", { name: "EN", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveTitle("Market Window | From public records to a dated forecast window");
    await expect(page.locator(".hero .text-link")).toContainText(ENTRY_LABEL.en);
    await expect(page.locator("#close .btn-coral")).toContainText(ENTRY_LABEL.en);
    await expect(page.locator(".footer-links").getByRole("link", { name: ENTRY_LABEL.en })).toHaveAttribute("href", APP_ROUTE);
    await expect(await entryHrefs(page)).toEqual([APP_ROUTE, APP_ROUTE, APP_ROUTE]);
    expect(await page.evaluate(() => localStorage.getItem("mw-lang"))).toBe("en");

    // The choice survives a reload.
    await page.reload();
    await settle(page);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toContainText("until launch?");

    await toggle.getByRole("button", { name: "ไทย", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "th");
    await expect(page.locator("h1")).toContainText("ตลาดยังรออยู่ไหม");
    expect(await page.evaluate(() => localStorage.getItem("mw-lang"))).toBe("th");
  });

  test("has no axe violations in Thai or English", async ({ page }) => {
    // Axe judges the settled page: scroll reveals fade sections in, so check with motion off.
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const lang of ["th", "en"] as const) {
      await page.goto(`/?lang=${lang}`);
      await settle(page);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      expect(await axeViolations(page), `axe violations on landing (${lang})`).toEqual([]);
    }
  });

  test("exposes the bilingual replay control when the shared tour is ready", async ({ page }) => {
    await page.goto("/");
    const replay = page.locator("[data-mw-tour-open]");
    await expect(replay).toBeHidden();
    await page.evaluate(() => document.documentElement.setAttribute("data-mw-tour-ready", ""));
    await expect(page.getByRole("button", { name: "Replay tour" })).toBeVisible();
    await page.getByRole("button", { name: "ไทย", exact: true }).click();
    await expect(page.getByRole("button", { name: "ดูทัวร์อีกครั้ง" })).toBeVisible();
    await page.locator(".hero .text-link").focus();
    await page.keyboard.press("Tab");
    await expect(replay).toBeFocused();
  });

  test("offers one direct app entry in both languages, with no intermediate page", async ({ page }) => {
    for (const lang of ["th", "en"] as const) {
      await page.goto(`/?lang=${lang}`);
      await settle(page);
      await expect(page.locator("body")).toHaveAttribute("data-page", "landing");
      expect(await entryHrefs(page), `entry links (${lang})`).toEqual([APP_ROUTE, APP_ROUTE, APP_ROUTE]);
      const labels = await page.locator("a[href]").evaluateAll((els, route) =>
        els.filter((el) => el.getAttribute("href") === route).map((el) => (el.textContent ?? "").trim()), APP_ROUTE);
      expect(labels, `entry labels (${lang})`).toEqual([ENTRY_LABEL[lang], ENTRY_LABEL[lang], ENTRY_LABEL[lang]]);
    }
  });
});

const VIEWPORTS = [
  { name: "phone", width: 390, height: 844 },
  { name: "desktop", width: 1366, height: 900 },
  { name: "wide desktop", width: 1920, height: 1080 },
] as const;

for (const vp of VIEWPORTS) {
  test(`no horizontal scroll at ${vp.width}px: /`, async ({ page }, info) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const lang of ["th", "en"] as const) {
      await page.goto(`/?lang=${lang}`);
      await settle(page);
      const metrics = await page.evaluate(() => ({
        docScroll: document.documentElement.scrollWidth,
        docClient: document.documentElement.clientWidth,
        bodyScroll: document.body.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(metrics.docScroll, `/ ${lang} ${vp.name} documentElement.scrollWidth`).toBeLessThanOrEqual(metrics.docClient);
      expect(metrics.bodyScroll, `/ ${lang} ${vp.name} body.scrollWidth`).toBeLessThanOrEqual(metrics.docClient);
      expect(metrics.docClient).toBeLessThanOrEqual(metrics.innerWidth);

      // body hides overflow, so also check every text-bearing element stays inside the viewport.
      const clipped = await page.evaluate(() => {
        const out: string[] = [];
        const nodes = document.querySelectorAll<HTMLElement>("h1, h2, h3, p, a, button, li, .question, .ledger-row, .finder-row");
        const width = window.innerWidth;
        nodes.forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) return;
          if (r.left < -1 || r.right > width + 1) {
            out.push(`${el.tagName.toLowerCase()}.${el.className || "(none)"} [${Math.round(r.left)}, ${Math.round(r.right)}] > ${width}`);
          }
        });
        return out;
      });
      const lines = await page.locator(".hero-title .line").evaluateAll(elements =>
        elements.map(element => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return range.getClientRects().length;
        }));
      expect(lines, "both headline phrases fit on their own lines").toEqual([1, 1]);
      expect(clipped, `/ ${lang} ${vp.name} elements outside the viewport`).toEqual([]);
      await page.screenshot({ path: info.outputPath(`landing-${lang}-${vp.width}.png`), animations: "disabled", fullPage: true });
    }
  });
}

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("shows the hero scene and the product frames already in place without scroll animation", async ({ page }) => {
    await page.goto("/");
    await settle(page);

    await expect(page.locator(".scene-svg .focus")).toBeVisible();
    await expect(page.locator(".scene-svg .ink-chart")).toHaveCSS("animation-name","none");
    await expect(page.locator(".walkthrough")).toHaveAttribute("href", "/app/#/drug/U%3A53AXN4NNHX/");
    await expect(page.locator(".scene-particles canvas")).toHaveCount(0);

    // Without motion the tour is an ordinary stack: no pinning, every step visible.
    const tour = page.locator("#product");
    await tour.scrollIntoViewIfNeeded();
    expect(await tour.evaluate((el) => getComputedStyle(el.querySelector(".tour-sticky")!).position)).toBe("static");
    for (const step of ["1", "2", "3"]) await expect(tour.locator(`.tour-step[data-s="${step}"]`)).toBeVisible();

    // Count-up numbers are at their final values immediately.
    const proof = page.locator("#proof");
    await proof.scrollIntoViewIfNeeded();
    await expect(proof.locator(".ledger-row").nth(1).locator(".l-strong .num .count")).toHaveText("132");
    await expect(proof.locator(".ledger-row").nth(2).locator(".l-strong .num .count")).toHaveText("183");
    await expect(proof.locator(".ledger-row").nth(3).locator(".l-strong .num .count")).toHaveText("229");
  });

  test("the hero search opens the live drug page", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    await page.locator("#drug-q").fill("sitagliptin");
    await page.route("**/app/", route => route.fulfill({ body: "App route" }));
    await page.locator("#finder button[type=submit]").click();
    await expect(page).toHaveURL(/\/app\/#\/live\/sitagliptin$/);
    await page.goBack();
    await page.getByRole("link", { name: "metformin", exact: true }).click();
    await expect(page).toHaveURL(/\/app\/#\/live\/metformin$/);
  });

  test("with JavaScript disabled the public page still carries its English content, quick links and app entry", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1366, height: 900 } });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator("h1")).toContainText("Will demand hold");
    await expect(page.locator("h1")).toContainText("until launch?");
    await expect(page.getByRole("link", { name: "metformin", exact: true })).toHaveAttribute("href", "/app/#/live/metformin");
    await expect(page.locator(".finder-row")).toBeHidden();
    await expect(page.locator("#proof .ledger")).toContainText("132");
    await expect(page.locator(".footer-legal")).toContainText("Decision support only");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator(".hero .text-link")).toContainText(ENTRY_LABEL.en);
    await expect(await entryHrefs(page)).toEqual([APP_ROUTE, APP_ROUTE, APP_ROUTE]);
    await context.close();
  });
});
