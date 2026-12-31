import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page, type Route } from "@playwright/test";

// LIVE-3d: Thai e-GP procurement awards in the live dossier. Written for the Main
// to run after mounting EgpSection in LiveDossier. Every request is mocked:
// the Worker route /api/egp/contracts and the other live sources, so the test
// never touches the network. As with passages.spec.ts the build needs
// VITE_MW_API_BASE set so the browser client calls the Worker path.

const here = dirname(fileURLToPath(import.meta.url));
const fixtureDir = join(here, "../tests/live/fixtures");
const fixture = (name: string) => JSON.parse(readFileSync(join(fixtureDir, name), "utf8"));

const approximateNone = fixture("rxnav-approximate-none.json");
const thaiNone = {
  source: {
    titleTh: "ราคากลางยา",
    titleEn: "Median drug prices",
    issuer: "Test",
    announcementDate: "2026-11-16",
    sourceFile: "synthetic",
    sourceSha256: "0".repeat(64),
    convertedAt: "2026-12-20T00:00:00.000Z",
    note: "synthetic",
  },
  rows: [],
};

const FETCHED_AT = "2026-12-21T05:00:00.000Z";
const SOURCE = "Thai e-GP, DGA Open Government Data API (opend.data.go.th)";

function project(overrides: Record<string, unknown> = {}) {
  return {
    projectId: "68019000001",
    projectName: "จัดซื้อเมทฟอร์มิน 500 มก. ยาเม็ด",
    projectType: "จัดซื้อยา",
    buyer: "โรงพยาบาลตัวอย่าง",
    buyerSub: "กลุ่มงานเภสัชกรรม",
    method: "คัดเลือก",
    announceDate: "2024-08-20",
    transactionDate: "2025-05-28",
    budgetThb: 1500000,
    referencePriceThb: 1650000.5,
    agreedPriceThb: 1498000,
    status: "ลงนามสัญญาแล้ว",
    province: "กรุงเทพมหานคร",
    winners: [
      {
        name: "บริษัท ตัวอย่างยา จำกัด",
        contractNo: "สข.123/2568",
        contractDate: "2025-05-28",
        priceThb: 1498000,
        status: "ลงนามสัญญา",
      },
    ],
    ...overrides,
  };
}

function okEnvelope(mode: "full" | "truncated" | "empty") {
  if (mode === "empty") {
    return {
      data: {
        query: "metformin",
        years: [2568, 2569],
        projects: [],
        byYear: [
          { year: 2568, total: 0, returned: 0, truncated: false },
          { year: 2569, total: 0, returned: 0, truncated: false },
        ],
        total: 0,
        returned: 0,
        truncated: false,
      },
      source: SOURCE,
      url: "https://govspending.data.go.th/",
      fetchedAt: FETCHED_AT,
      total: 0,
    };
  }
  const projects =
    mode === "truncated"
      ? [
          project(),
          project({
            projectId: "68819000002",
            projectName: "METFORMIN + SITAGLIPTIN 50/500 mg",
            buyer: "โรงพยาบาลตัวอย่างสี่",
            buyerSub: "",
            method: "ตลาดอิเล็กทรอนิกส์ (e-market)",
            transactionDate: null,
            budgetThb: 2400000,
            referencePriceThb: null,
            agreedPriceThb: null,
            winners: [],
          }),
        ]
      : [
          project(),
          project({
            projectId: "68019000002",
            projectName: "Procurement of METFORMIN HYDROCHLORIDE 850 mg tablets",
            buyer: "โรงพยาบาลตัวอย่างสอง",
            buyerSub: "",
            method: "ประกวดราคาอิเล็กทรอนิกส์ (e-bidding)",
            transactionDate: "2025-01-01",
            budgetThb: null,
            referencePriceThb: 420000,
            agreedPriceThb: 415000.25,
            winners: [
              {
                name: "บริษัท ตัวอย่างเวชภัณฑ์ จำกัด",
                contractNo: "สข.456/2568",
                contractDate: "2025-01-01",
                priceThb: 415000.25,
                status: "ลงนามสัญญา",
              },
            ],
          }),
        ];
  const total = mode === "truncated" ? 316 : 2;
  return {
    data: {
      query: "metformin",
      years: [2569],
      projects,
      byYear: [{ year: 2569, total, returned: projects.length, truncated: mode === "truncated" }],
      total,
      returned: projects.length,
      truncated: mode === "truncated",
    },
    source: SOURCE,
    url: "https://govspending.data.go.th/",
    fetchedAt: FETCHED_AT,
    total,
    ...(mode === "truncated" ? { truncated: true } : {}),
  };
}

async function fulfillJson(route: Route, body: unknown, status = 200) {
  await route.fulfill({
    status,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
    },
    body: JSON.stringify(body),
  });
}

type EgpMode = "full" | "truncated" | "empty" | "error" | "server-error";

async function installMocks(page: Page, egpMode: EgpMode = "full") {
  const egpCalls: string[] = [];
  await page.route("**/api/egp/contracts**", async (route) => {
    egpCalls.push(route.request().url());
    if (egpMode === "error") {
      return fulfillJson(
        route,
        {
          data: null,
          source: SOURCE,
          url: "https://govspending.data.go.th/",
          fetchedAt: FETCHED_AT,
          error: "e-GP service not configured",
          status: 503,
          errorCode: "EGP_NOT_CONFIGURED",
        },
        503,
      );
    }
    if (egpMode === "server-error") {
      return fulfillJson(
        route,
        {
          data: null,
          source: SOURCE,
          url: "https://govspending.data.go.th/",
          fetchedAt: FETCHED_AT,
          error: "e-GP upstream returned HTTP 500",
          status: 500,
          errorCode: "EGP_UPSTREAM_ERROR",
        },
        500,
      );
    }
    return fulfillJson(route, okEnvelope(egpMode));
  });

  // Other live sections may mount beside this one; keep the test offline.
  await page.route("**/thai/median-prices-20261116.json", (route) => fulfillJson(route, thaiNone));
  await page.route("https://rxnav.nlm.nih.gov/**", (route) => fulfillJson(route, approximateNone));
  await page.route("https://api.fda.gov/**", (route) => fulfillJson(route, { error: "Not found" }, 404));
  await page.route("https://clinicaltrials.gov/**", (route) =>
    fulfillJson(route, { studies: [], totalCount: 0 }),
  );
  await page.route("https://opendata.nhsbsa.net/**", (route) =>
    fulfillJson(route, { success: true, result: { resources: [] } }),
  );
  return { egpCalls };
}

test("e-GP table shows awards, totals, note and source line", async ({ page }) => {
  const { egpCalls } = await installMocks(page, "full");
  await page.goto("/?lang=en&theme=light#/live/metformin?typed=metformin");

  const section = page.getByTestId("live-egp");
  await expect(section).toBeVisible();
  await expect(section.getByRole("heading", { level: 2 })).toHaveText("Thai e-GP procurement awards");
  expect(egpCalls.length).toBeGreaterThan(0);
  expect(egpCalls[0]).toContain("/api/egp/contracts?q=metformin");

  // Totals line uses the upstream total and the number of rows shown.
  await expect(section.getByTestId("egp-totals")).toHaveText("2 projects found in FY 2569, showing 2");

  const table = section.getByTestId("egp-table");
  await expect(table.locator("caption")).toHaveText("e-GP contract awards matching metformin");
  const header = await table.locator("thead th").allTextContents();
  expect(header).toEqual([
    "Transaction date",
    "Buyer",
    "Project name",
    "Method",
    "Budget (THB)",
    "Agreed price (THB)",
    "Winner",
  ]);

  const rows = section.getByTestId("egp-row");
  await expect(rows).toHaveCount(2);
  const first = rows.first();
  await expect(first).toContainText("28 May 2025");
  await expect(first).toContainText("โรงพยาบาลตัวอย่าง");
  await expect(first).toContainText("จัดซื้อเมทฟอร์มิน 500 มก. ยาเม็ด");
  await expect(first).toContainText("คัดเลือก");
  await expect(first).toContainText("1,500,000.00");
  await expect(first).toContainText("1,498,000.00");
  await expect(first).toContainText("บริษัท ตัวอย่างยา จำกัด");
  await expect(first).toContainText("Contract สข.123/2568");
  // Project names keep their original language and are tagged Thai for screen readers.
  await expect(first.locator("td.egp-project")).toHaveAttribute("lang", "th");

  const second = rows.nth(1);
  await expect(second).toContainText("Procurement of METFORMIN HYDROCHLORIDE 850 mg tablets");
  await expect(second).toContainText("1 Jan 2025");
  await expect(second).toContainText("Not stated");

  await expect(section.getByTestId("egp-note")).toContainText("combination products");
  await expect(section.getByTestId("egp-note")).toContainText("Check each project");
  await expect(section.getByTestId("egp-truncated")).toHaveCount(0);
  const source = section.getByTestId("egp-source");
  await expect(source).toContainText("Source: Thai e-GP, DGA Open Government Data API (opend.data.go.th).");
  await expect(source).toContainText("Fetched");
});

test("truncated results show the upstream total, rows shown and a truncation note", async ({ page }) => {
  await installMocks(page, "truncated");
  await page.goto("/?lang=en&theme=light#/live/metformin?typed=metformin");

  const section = page.getByTestId("live-egp");
  await expect(section.getByTestId("egp-totals")).toHaveText("316 projects found in FY 2569, showing 2");
  await expect(section.getByTestId("egp-truncated")).toBeVisible();
  await expect(section.getByTestId("egp-truncated")).toContainText("100");
  await expect(section.getByTestId("egp-row")).toHaveCount(2);
  await expect(section.getByTestId("egp-row").nth(1)).toContainText("Not stated");
});

test("empty result explains keyword matching and keeps the source line", async ({ page }) => {
  await installMocks(page, "empty");
  await page.goto("/?lang=en&theme=light#/live/metformin?typed=metformin");

  const section = page.getByTestId("live-egp");
  await expect(section.getByTestId("egp-empty")).toHaveText(
    "No e-GP contract awards found for metformin in FY 2568–2569.",
  );
  await expect(section).toContainText("A missing row does not mean the drug was not procured.");
  await expect(section.getByTestId("egp-table")).toHaveCount(0);
  await expect(section.getByTestId("egp-source")).toContainText("Thai e-GP");
});

test("Worker or upstream error shows the error envelope and a retry button", async ({ page }) => {
  await installMocks(page, "error");
  await page.goto("/?lang=en&theme=light#/live/metformin?typed=metformin");

  const section = page.getByTestId("live-egp");
  await expect(section.getByRole("alert")).toContainText("e-GP service not configured");
  await expect(section.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(section.getByTestId("egp-table")).toHaveCount(0);
});

test("Thai labels, headers and prompt use professional terms", async ({ page }) => {
  await installMocks(page, "truncated");
  await page.goto("/?lang=th&theme=light#/live/metformin?typed=metformin");

  const section = page.getByTestId("live-egp");
  await expect(section).toBeVisible();
  await expect(section.getByRole("heading", { level: 2 })).toHaveText("ผลการจัดซื้อจัดจ้างภาครัฐผ่านระบบ e-GP");
  await expect(section.getByTestId("egp-totals")).toContainText("พบ 316 โครงการในปีงบประมาณ 2569 แสดง 2 รายการ");
  const header = await section.getByTestId("egp-table").locator("thead th").allTextContents();
  expect(header).toEqual([
    "วันที่เกิดรายการ",
    "หน่วยงานผู้ซื้อ",
    "ชื่อโครงการ",
    "วิธีจัดซื้อจัดจ้าง",
    "วงเงินงบประมาณ (บาท)",
    "ราคาที่ตกลง (บาท)",
    "ผู้ชนะการเสนอราคา",
  ]);
  await expect(section.getByTestId("egp-row").first()).toContainText("28 พ.ค. 2568");
  await expect(section.getByTestId("egp-note")).toContainText("ยาสูตรผสม");
  await expect(section.getByTestId("egp-source")).toContainText("ที่มา: Thai e-GP");

  const text = await section.innerText();
  expect(text).not.toContain("—");
  expect(text).not.toContain("·");
});

test("390 px viewport keeps the page scrollable only inside the table region", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installMocks(page, "full");
  await page.goto("/?lang=th&theme=light#/live/metformin?typed=metformin");

  const section = page.getByTestId("live-egp");
  await expect(section.getByTestId("egp-row")).toHaveCount(2);

  const overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    view: window.innerWidth,
  }));
  expect(overflow.doc).toBeLessThanOrEqual(overflow.view + 1);
  expect(overflow.body).toBeLessThanOrEqual(overflow.view + 1);

  const wrap = section.getByTestId("egp-tablewrap");
  await expect(wrap).toHaveAttribute("tabindex", "0");
  await expect(wrap).toHaveAttribute("role", "region");
  await expect(wrap).toHaveAttribute("aria-label", /.+/);
  const box = await wrap.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeLessThanOrEqual(390);
  await wrap.focus();
  await page.keyboard.press("End");
  await expect.poll(() => wrap.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
});
