import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page, type Route } from "@playwright/test";

// LIVE-3b: Thai MOPH median drug prices in the live dossier. Every external request is mocked,
// including the bundled Thai JSON, so these tests never touch the network.

const here = dirname(fileURLToPath(import.meta.url));
const fixtureDir = join(here, "../tests/live/fixtures");
const fixture = (name: string) => JSON.parse(readFileSync(join(fixtureDir, name), "utf8"));

const thaiPrices = fixture("thai/recorded-median-prices.json");
const approximateMetformin = fixture("rxnav-approximate-metformin.json");
const propertiesMetformin = fixture("rxnav-properties-metformin.json");
const orangeNone = fixture("openfda-orangebook-none.json");

async function fulfillJson(route: Route, body: unknown, status = 200) {
  await route.fulfill({
    status,
    headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
    body: JSON.stringify(body),
  });
}

async function installMocks(page: Page) {
  await page.route("**/thai/median-prices-20261116.json", (route) => fulfillJson(route, thaiPrices));
  await page.route("https://rxnav.nlm.nih.gov/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/approximateTerm.json")) return fulfillJson(route, approximateMetformin);
    if (url.pathname.endsWith("/properties.json")) return fulfillJson(route, propertiesMetformin);
    return fulfillJson(route, { error: "Not found" }, 404);
  });
  await page.route("https://api.fda.gov/**", (route) => fulfillJson(route, orangeNone, 404));
  await page.route("https://clinicaltrials.gov/**", (route) =>
    fulfillJson(route, { studies: [], totalCount: 0 }),
  );
  await page.route("https://opendata.nhsbsa.net/**", (route) =>
    fulfillJson(route, { success: true, result: { resources: [] } }),
  );
  // The build targets the fixed fake Worker origin; keep the e-GP section offline here.
  await page.route("https://api.example.test/**", (route) =>
    fulfillJson(route, { data: null, source: "Market Window API", url: route.request().url(), error: "No mock" }, 404),
  );
}

test("candidate table, confirm, quantity and annual value at the median price", async ({ page }) => {
  await installMocks(page);
  await page.goto("/#/live/metformin?typed=metformin");

  const section = page.getByTestId("live-thai-prices");
  await expect(section).toBeVisible();
  await expect(section.getByRole("heading", { level: 2 })).toHaveText("Thai public-sector median prices");

  const table = section.getByTestId("thp-table");
  await expect(table).toBeVisible();
  await expect(table.locator("caption")).toContainText("Candidate rows for metformin in the Thai median price list");
  await expect(section.getByTestId("thp-row")).toHaveCount(9);

  const header = await table.locator("thead th").allTextContents();
  expect(header).toEqual([
    "This is the product I mean",
    "Generic name",
    "Strength",
    "Dosage form",
    "Unit",
    "Median price (THB per unit)",
  ]);

  const firstRow = section.getByTestId("thp-row").first();
  await expect(firstRow).toContainText("Metformin hydrochloride");
  await expect(firstRow).toContainText("500 mg");
  await expect(firstRow).toContainText("tab");
  await expect(firstRow).toContainText("1 เม็ด");
  await expect(firstRow).toContainText("0.40");

  // Source line: announcement date and short file hash.
  const source = section.getByTestId("thp-source");
  await expect(source).toContainText("Thai Ministry of Public Health median drug prices");
  await expect(source).toContainText("16 Nov 2026");
  await expect(source).toContainText("6493556d5ded");

  // Nothing is calculated before the user ticks "This is the product I mean" on one row.
  const radios = section.getByRole("radio", { name: "This is the product I mean" });
  await expect(radios).toHaveCount(9);
  await expect(section.getByTestId("thp-qty")).toHaveCount(0);
  await expect(section.getByTestId("thp-value")).toHaveCount(0);
  await expect(section).not.toContainText("THB per year");

  await radios.first().check();
  await expect(radios.first()).toBeChecked();
  const qty = section.getByTestId("thp-qty");
  await expect(qty).toBeVisible();
  await expect(qty).toHaveAccessibleName("Expected annual quantity (units)");
  await expect(section.getByTestId("thp-value")).toHaveCount(0);

  await qty.fill("1000");
  const value = section.getByTestId("thp-value");
  await expect(value).toBeVisible();
  await expect(value).toContainText("Estimate at the public-sector median price ceiling, not a sales forecast");
  await expect(value).toContainText("400.00 THB per year");
  await expect(value).toContainText("1,000 units x 0.40 THB = 400.00 THB per year");

  // Changing the confirmed row recalculates with that row's own median price (6.13 for PR tab 750 mg).
  await radios.nth(3).check();
  await expect(section.getByTestId("thp-estimate")).toContainText("Metformin hydrochloride, 750 mg, PR tab, (1 เม็ด)");
  await expect(value).toContainText("6,130.00 THB per year");
  await expect(value).toContainText("1,000 units x 6.13 THB = 6,130.00 THB per year");

  // An empty or zero quantity hides the value again.
  await qty.fill("0");
  await expect(section.getByTestId("thp-value")).toHaveCount(0);
});

test("an ingredient missing from the list gets the no-candidate message", async ({ page }) => {
  await installMocks(page);
  await page.goto("/#/live/apixaban?typed=Apixaban");

  const section = page.getByTestId("live-thai-prices");
  await expect(section).toBeVisible();
  await expect(section.getByTestId("thp-empty")).toContainText(
    "The ingredient apixaban is not on the 16 Nov 2026 Thai median price list.",
  );
  await expect(section).toContainText("Absence does not mean the drug is unavailable in Thailand.");
  await expect(section.getByTestId("thp-table")).toHaveCount(0);
  await expect(section.getByRole("radio")).toHaveCount(0);
  await expect(section.getByTestId("thp-source")).toContainText("16 Nov 2026");
});

test("Thai language labels and result", async ({ page }) => {
  await installMocks(page);
  await page.goto("/?lang=th#/live/metformin?typed=metformin");

  const section = page.getByTestId("live-thai-prices");
  await expect(section).toBeVisible();
  await expect(section.getByRole("heading", { level: 2 })).toHaveText("ราคากลางยาภาครัฐของไทย");
  await expect(section.getByTestId("thp-table").locator("caption")).toContainText("บัญชีราคากลางยาไทย");
  await expect(section.getByTestId("thp-source")).toContainText("16 พ.ย. 2569");
  await expect(section.getByTestId("thp-source")).toContainText("6493556d5ded");

  const header = await section.getByTestId("thp-table").locator("thead th").allTextContents();
  expect(header).toEqual([
    "รายการนี้คือยาที่ต้องการ",
    "ชื่อยาสามัญ",
    "ความแรง",
    "รูปแบบยา",
    "หน่วย",
    "ราคากลาง (บาทต่อหน่วย)",
  ]);

  const radios = section.getByRole("radio", { name: "รายการนี้คือยาที่ต้องการ" });
  await expect(radios).toHaveCount(9);
  await expect(section.getByTestId("thp-hint")).toContainText("เลือกช่องรายการนี้คือยาที่ต้องการในหนึ่งรายการก่อน");
  await expect(section.getByTestId("thp-value")).toHaveCount(0);

  await radios.first().check();
  const qty = section.getByTestId("thp-qty");
  await expect(qty).toHaveAccessibleName("ปริมาณที่คาดว่าจะใช้ต่อปี (หน่วย)");
  await qty.fill("1000");

  const value = section.getByTestId("thp-value");
  await expect(value).toContainText("ประมาณการที่ราคากลางภาครัฐซึ่งเป็นเพดานราคา ไม่ใช่การพยากรณ์ยอดขาย");
  await expect(value).toContainText("400.00 บาทต่อปี");
  await expect(value).toContainText("1,000 หน่วย x 0.40 บาท = 400.00 บาทต่อปี");
});

test("390 px viewport has no horizontal page scroll before or after confirmation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installMocks(page);
  await page.goto("/?lang=th#/live/metformin?typed=metformin");

  const section = page.getByTestId("live-thai-prices");
  await expect(section).toBeVisible();
  await expect(section.getByTestId("thp-row")).toHaveCount(9);

  const assertNoPageOverflow = async () => {
    const overflow = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      width: window.innerWidth,
    }));
    expect(overflow.doc).toBeLessThanOrEqual(overflow.width);
    expect(overflow.body).toBeLessThanOrEqual(overflow.width);
  };

  // The table may scroll inside its own wrapper, but not widen the page.
  const wrap = section.locator(".thp-tablewrap");
  const box = await wrap.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeLessThanOrEqual(390);
  await assertNoPageOverflow();

  await section.getByRole("radio", { name: "รายการนี้คือยาที่ต้องการ" }).first().check();
  await section.getByTestId("thp-qty").fill("1000");
  await expect(section.getByTestId("thp-value")).toContainText("400.00 บาทต่อปี");
  await assertNoPageOverflow();

  // The same holds in English with a long combination row label.
  await page.goto("/?lang=en#/live/metformin?typed=metformin");
  await expect(section.getByTestId("thp-row")).toHaveCount(9);
  await section.getByRole("radio", { name: "This is the product I mean" }).first().check();
  await section.getByTestId("thp-qty").fill("1000");
  await expect(section.getByTestId("thp-value")).toContainText("400.00 THB per year");
  await assertNoPageOverflow();
});
