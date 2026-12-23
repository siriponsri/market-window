import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.skip(process.env.MW_E2E_FULL !== "1", "Needs the real pack.");
const open = (id: string, lang = "en") => `/?lang=${lang}#/drug/${encodeURIComponent(id)}/patent`;

for (const lang of ["en", "th"]) for (const width of [1440, 390]) {
  test(`${lang} ${width}: FDA listings show counts, dates, products and sources`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(open("U:53AXN4NNHX", lang));
    await expect(page.getByTestId("us-listing-facts").locator("dd")).toHaveText(
      ["43", lang === "en" ? "3 Mar 2043" : "3 มี.ค. 2586", "7", lang === "en" ? "19 Mar 2029" : "19 มี.ค. 2572"]);
    const rows = page.getByTestId("us-patents").locator("tbody tr");
    await expect(rows).toHaveCount(8);
    await expect(rows.first()).toContainText(/12778894.*U-3162.*WEGOVY, NDA218316/s);
    await expect(page.getByTestId("us-exclusivities").locator("tbody tr")).toHaveCount(7);
    const toggle = page.getByTestId("us-patents-toggle");
    await toggle.click();
    await expect(rows).toHaveCount(43);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // Scrolled, the sticky top bar can cover part of a source button.
    await page.evaluate(() => window.scrollTo(0, 0));
    const report = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(report.violations.map(({ id, nodes }) => [id, nodes[0].target])).toEqual([]);
    await rows.first().getByRole("button").click();
    await expect(page.getByTestId("g3c-drawer")).toContainText("patent.txt line");
  });
}

test("a drug with exclusivities only has no patent table", async ({ page }) => {
  await page.goto(open("U:1326R5J1IA"));
  await expect(page.getByTestId("us-exclusivities")).toContainText(/New chemical entity.*NCE.*11 Sep 2031.*PIXCLARA/s);
  await expect(page.getByTestId("us-patents")).toHaveCount(0);
});

test("a removal request is shown and only its own listing leaves the latest date", async ({ page }) => {
  await page.goto(open("U:7M19191IKG"));
  await expect(page.getByTestId("us-patents").getByText("FDA records a request to remove this listing")).toHaveCount(2);
  await expect(page.getByTestId("us-patents")).toContainText(/1 Nov 2025.*Date has passed.*With paediatric exclusivity: 1 May 2026/s);
  await expect(page.getByTestId("us-listing-facts").locator("dd").nth(1)).toHaveText("1 May 2026");
});

test("a drug without FDA listings has no Patent page", async ({ page }) => {
  await page.goto(open("U:2PU6O23V1G"));
  await expect(page.getByTestId("g3-empty-view")).toBeVisible();
  await expect(page.getByTestId("us-patents")).toHaveCount(0);
});
