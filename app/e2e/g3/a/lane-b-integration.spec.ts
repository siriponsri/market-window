import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const fixtureDossier = "/#/drug/" + encodeURIComponent("FICTIONAL SAMPLE 1");

// Synthetic, independently repinned fixture: remove Singapore regulatory entries only.
// The production verifier still checks the complete synthetic hash chain.
for (const lang of ["en", "th"] as const) {
  test(`B1 synthetic missing Singapore stays bounded (${lang})`, async ({ page, request }) => {
    test.skip(process.env.MW_E2E_FULL === "1", "Synthetic fixture requires the fictional dossier.");
    const original = JSON.parse(readFileSync("pins.json", "utf8")).g3 as string;
    const base = `/g3/${original}`;
    const read = async (name: string) => (await request.get(`${base}/${name}`)).json();
    const modules = await read("b/modules.json");
    const before = modules.entries.length;
    modules.entries = modules.entries.filter((e: { module: string; drugId: string; row: { country: string } }) =>
      !(e.module === "regulatory" && e.drugId === "FICTIONAL SAMPLE 1" && e.row.country === "SG"));
    expect(modules.entries.length).toBeLessThan(before);
    const hash = (body: string) => createHash("sha256").update(body).digest("hex");
    const memberBody = JSON.stringify(modules);
    const lane = await read("b/manifest.json");
    lane.members["modules.json"] = { sha256: hash(memberBody), size_bytes: Buffer.byteLength(memberBody) };
    const laneBody = JSON.stringify(lane);
    const root = await read("manifest.json");
    root.lanes.b = { sha256: hash(laneBody), size_bytes: Buffer.byteLength(laneBody) };
    const rootBody = JSON.stringify(root);
    const syntheticPin = hash(rootBody);
    await page.route("**/assets/*.js", async route => {
      const response = await route.fetch();
      const body = (await response.text()).replaceAll(original, syntheticPin);
      await route.fulfill({ response, body });
    });
    await page.route(`**/g3/${syntheticPin}/**`, async route => {
      const url = route.request().url();
      const suffix = url.split(`/g3/${syntheticPin}/`)[1];
      const body = suffix === "manifest.json" ? rootBody : suffix === "b/manifest.json" ? laneBody :
        suffix === "b/modules.json" ? memberBody : undefined;
      if (body !== undefined) await route.fulfill({ status: 200, contentType: "application/json", body });
      else await route.fulfill({ response: await route.fetch({ url: url.replace(syntheticPin, original) }) });
    });
    await page.goto(`/?lang=${lang}${fixtureDossier.slice(1)}/regulatory`);
    if (lang === "th") await page.getByRole("button", { name: "ไทย" }).click();
    await expect(page.getByTestId("regulatory-table")).toBeVisible();
    await expect(page.getByTestId("regulatory-table").locator('[data-country="SG"]')).toHaveCount(0);
    await expect(page.locator("main .jur-list li").filter({ hasText: lang === "en" ? "Singapore" : "สิงคโปร์" }))
      .toContainText(lang === "en" ? "Unavailable: no record in this scope" : "ไม่พร้อมใช้งาน: ไม่มีบันทึกในขอบเขตนี้");
    await expect(page.locator("main")).toContainText(lang === "en" ? "not legal advice" : "ไม่ใช่คำแนะนำทางกฎหมาย");
    // Large lane members may still be loading through the route when the checks finish.
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });
}

// Synthetic corruption of a staged lane member exercises the integrity failure path.
for (const lang of ["en", "th"] as const) {
  for (const module of ["competitor", "regulatory"] as const) {
    test(`B1 incompatible ${module} closes the view (${lang})`, async ({ page }) => {
      test.skip(process.env.MW_E2E_FULL === "1", "Synthetic fixture requires the fictional dossier.");
      await page.route("**/g3/**/b/modules.json", async route => {
        const response = await route.fetch();
        const json = await response.json();
        json.syntheticIntegrityFailure = true;
        await route.fulfill({ response, json });
      });
      await page.goto(`${fixtureDossier}/${module}?lang=${lang}`);
      if (lang === "th") await page.getByRole("button", { name: "ไทย" }).click();
      await expect(page.getByRole("main")).toContainText(lang === "en"
        ? "The installed edition is not compatible with the base pack, so the view stays closed."
        : "รุ่นข้อมูลที่ติดตั้งไม่เข้ากับชุดข้อมูลหลัก มุมมองนี้จึงปิดไว้");
      await expect(page.getByTestId(module === "competitor" ? "competitor-presentations" : "regulatory-table")).toHaveCount(0);
    });
  }
}
const routes = {
  market: { en: "Market", th: "ตลาด", table: "market-awards", locator: "/market/awards/2" },
  competitor: { en: "Competitor", th: "คู่แข่ง", table: "competitor-presentations", locator: "/competitor/presentations/0" },
  regulatory: { en: "Regulatory", th: "กฎระเบียบ", table: "regulatory-table", locator: "/regulatory/0" },
} as const;

async function navigate(page: Page, route: keyof typeof routes) {
  const viewport = page.viewportSize();
  if (viewport && viewport.width < 900) await page.getByRole("button", { name: /Open menu|เปิดเมนู/ }).click();
  // Navigate the production dossier rail in either locale.
  const link = page.locator('a[href="' + fixtureDossier.slice(1) + "/" + route + '"]').first();
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp("/" + route + "$"));
  return page.getByTestId(routes[route].table);
}

async function checkDrawer(page: Page, source: Locator, locator: string, lang: "en" | "th", auditOpen: boolean) {
  await source.focus();
  await page.keyboard.press("Enter");
  const drawer = page.getByTestId("g3b-drawer");
  await expect(drawer).toHaveAttribute("aria-hidden", "false");
  await expect(drawer).toContainText(locator);
  await expect(drawer).toContainText("SHA-256");
  await expect(drawer.getByRole("button", { name: lang === "th" ? "ปิด" : "Close", exact: true })).toBeFocused();
  if (auditOpen) {
    await checkAxe(page);
    await checkBounds(page);
  }
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveAttribute("aria-hidden", "true");
  await expect(source).toBeFocused();
}

async function checkAxe(page: Page) {
  const report = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(report.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
}

async function checkBounds(page: Page) {
  const issues = await page.getByRole("main").evaluate((main) => {
    const root = document.documentElement;
    const width = root.clientWidth;
    const found = root.scrollWidth > width + 1 ? ["Page has horizontal overflow."] : [];
    const scrollers = new Set<Element>();
    for (const element of main.querySelectorAll("*")) {
      if (element.closest("svg, .sr-only, .drawer:not(.open), details:not([open]) > :not(summary)")) continue;
      if ([...scrollers].some((scroller) => scroller.contains(element))) continue;
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      if (rect.left < -1 || rect.right > width + 1) {
        found.push(element.tagName + " " + (element.getAttribute("data-testid") ?? element.className));
      }
      if (["auto", "scroll"].includes(getComputedStyle(element).overflowX)) scrollers.add(element);
    }
    return found;
  });
  expect(issues).toEqual([]);
}

test.describe("G3B production reader with the staged fictional dossier", () => {
  test.skip(process.env.MW_E2E_FULL === "1", "These route values use the staged five-drug fictional fixture.");

  for (const lang of ["en", "th"] as const) {
    test(`B1 source paths and regulatory boundary at mobile width (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      for (const route of ["competitor", "regulatory"] as const) {
        await page.goto(`/?lang=${lang}${fixtureDossier.slice(1)}/${route}`);
        await expect(page.getByTestId(routes[route].table)).toBeVisible();
        await expect(page.locator("main .status-block")).toContainText(lang === "th" ? "แหล่งที่มา" : "Source");
        if (route === "regulatory") {
          await expect(page.locator("main")).toContainText(lang === "th" ? "ไม่ใช่คำแนะนำทางกฎหมาย" : "not legal advice");
        } else {
          await expect(page.getByTestId("count-presentations")).toHaveCSS("text-align", "right");
        }
        const basis = page.locator("main details.basis");
        await basis.locator("summary").click();
        await expect(basis.locator("td.source-id").first()).toBeVisible();
        const locator = basis.locator("td.locator").first();
        await locator.evaluate(el => { el.textContent = "synthetic-long-identifier-".repeat(12); });
        expect(await locator.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        await checkBounds(page);
      }
    });
  }

  test("Market separates gaps, a reported zero and the unallocated Thai tender", async ({ page }) => {
    await page.goto(fixtureDossier);
    const awards = await navigate(page, "market");
    const panel = page.locator('[data-testid="market-panel"][data-measure="prescriptions"]');
    const series = panel.getByTestId("market-table").locator("tbody tr").filter({ hasText: "FFSU" });
    for (const [period, state, text] of [
      ["2025-Q1", "reported", "17"], ["2025-Q2", "suppressed", "Suppressed by the source"],
      ["2025-Q3", "missing", "Missing quarter"], ["2025-Q4", "zero", "Reported zero"],
      ["2026-Q1", "after", "After the last observation"],
    ]) {
      const row = series.filter({ has: page.locator("td:nth-child(2)").filter({ hasText: new RegExp("^" + period + "$") }) });
      await expect(row).toHaveAttribute("data-state", state);
      await expect(row).toContainText(text);
    }
    const mcou = panel.getByTestId("market-table").locator("tbody tr").filter({ hasText: "MCOU" })
      .filter({ has: page.locator("td:nth-child(2)").filter({ hasText: /^2025-Q4$/ }) });
    await expect(mcou.locator("td").nth(2)).toHaveText("111 prescriptions");
    const tender = awards.locator("tbody tr").filter({ hasText: "FIC-002" });
    await expect(tender).toContainText("Tender level, not allocated");
    await expect(tender).toContainText("9,000 THB");
    await expect(tender).toContainText("Covers 2 drugs");
    await expect(awards.locator("tbody tr").filter({ hasText: "FIC-001" })).toHaveCount(1);
    await page.reload();
    await expect(tender).toContainText("Whole tender value");
    await page.getByRole("link", { name: "Back to the dossier" }).click();
    await expect(page.getByTestId("last-supported")).toBeVisible();
  });

  test("Competitor shows two presentations, one holder, two manufacturers and one pipeline lead", async ({ page }) => {
    await page.goto(fixtureDossier);
    const table = await navigate(page, "competitor");
    await expect(table.locator("tbody tr")).toHaveCount(2);
    await expect(table).toContainText("10 mg");
    await expect(table).toContainText("20 mg");
    await expect(table.getByTestId("no-launch")).toHaveCount(2);
    for (const [role, count] of [["presentations", "2"], ["holder", "1"], ["manufacturer", "2"], ["lead", "1"]]) {
      await expect(page.getByTestId("count-" + role)).toHaveText(count);
    }
    await expect(page.getByTestId("competitor-roles")).toContainText("FIC-TRIAL-1");
    await page.goBack();
    await expect(page.getByTestId("last-supported")).toBeVisible();
  });

  test("Regulatory preserves separate US, Singapore, Thai and ASEAN rows", async ({ page }) => {
    await page.goto(fixtureDossier);
    const table = await navigate(page, "regulatory");
    await expect(table.locator("tbody tr")).toHaveCount(4);
    for (const country of ["US", "SG", "TH", "ASEAN"]) {
      await expect(table.locator('tbody tr[data-country="' + country + '"]')).toHaveCount(1);
      await expect(page.getByTestId("regulatory-map").locator('[data-country="' + country + '"]')).toBeVisible();
    }
    await expect(table.locator('[data-country="US"]').getByTestId("status-draft")).toBeVisible();
    const thai = table.locator('[data-country="TH"]');
    await expect(thai.getByTestId("unresolved")).toHaveCount(2);
    await expect(thai).toContainText(/registration/i);
    await expect(thai).toContainText(/waiver/i);
    await expect(table.locator('[data-country="ASEAN"]')).toContainText(/national adoption evidence/i);
  });

  for (const width of [390, 1280, 1440]) {
    for (const lang of ["en", "th"] as const) {
      test("keyboard source drawer, axe and bounds in " + lang + " at " + width + " px", async ({ page }) => {
        test.setTimeout(60_000);
        await page.setViewportSize({ width, height: 900 });
        await page.goto(fixtureDossier);
        if (lang === "th") await page.getByRole("button", { name: "ไทย" }).click();
        for (const route of ["market", "competitor", "regulatory"] as const) {
          const table = await navigate(page, route);
          await expect(page.getByRole("heading", { level: 1 })).toHaveText(routes[route][lang]);
          await expect(page.locator("html")).toHaveAttribute("lang", lang);
          await expect(table).toBeVisible();
          await checkBounds(page);
          await checkAxe(page);
          const rows = table.locator("tbody tr");
          const sourceRow = route === "market" ? rows.filter({ hasText: "FIC-002" }) :
            route === "competitor" ? rows.filter({ hasText: "10 mg" }) :
            table.locator('tbody tr[data-country="US"]');
          await checkDrawer(page, sourceRow.getByRole("button"), routes[route].locator, lang, width === 390);
        }
      });
    }
  }
});
