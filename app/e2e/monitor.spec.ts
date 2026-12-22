import { expect, test, type Page, type Route } from "@playwright/test";

const FETCHED_AT = "2026-12-21T23:30:00.000Z";
const SOURCE = "Market Window monitor";

const ITEM = {
  id: "metformin",
  ingredient: "metformin",
  rxcui: "6809",
  frequency: "weekly",
  weekday: 1,
  createdAt: "2026-12-20T00:00:00.000Z",
  expiresAt: "2027-01-19T00:00:00.000Z",
  lastRunAt: "2026-12-21T23:05:00.000Z",
  lastReportDate: "2026-12-21",
  expired: false,
  nextRunAt: "2026-12-27T23:00:00.000Z",
};

const REPORT = {
  id: "metformin",
  ingredient: "metformin",
  date: "2026-12-21",
  generatedAt: "2026-12-21T23:05:00.000Z",
  providers: { research: { provider: "gemini", model: "gemini-test" }, writer: { provider: "typhoon", model: "typhoon-test" } },
  callCount: 2,
  droppedCount: 1,
  skipped: false,
  sections: {
    marketTrend: [
      {
        text: "ปริมาณการใช้เมทฟอร์มินในอังกฤษเพิ่มขึ้น 25% ในเดือนตุลาคม 2026",
        textEn: "NHS metformin volume rose 25% in October 2026.",
        sources: [
          { url: "https://api.fda.gov/drug/orangebook.json?search=metformin", label: "openFDA Orange Book", kind: "official" },
          { url: "https://news.example.test/metformin", label: "Metformin market news", kind: "web" },
        ],
      },
    ],
    patentTrend: [],
    summary: [],
    nextActions: [
      {
        text: "ตรวจสอบสถานะสิทธิบัตรก่อนวางแผนเปิดตัว",
        textEn: "Check patent status before planning a launch.",
        sources: [{ url: "https://api.fda.gov/drug/orangebook.json?search=metformin", label: "openFDA Orange Book", kind: "official" }],
      },
    ],
  },
  errors: [],
};

function envelope(data: unknown) {
  return { data, source: SOURCE, url: "https://api.example.test/api/monitor", fetchedAt: FETCHED_AT };
}

async function mockWorker(page: Page, state: { items: unknown[]; addCalls: number }, report = REPORT) {
  await page.route((url) => url.origin !== `http://127.0.0.1:${process.env.MW_E2E_PORT ?? 4179}`, (route) => route.abort());
  await page.route("https://api.example.test/api/monitor/**", async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (path === "/api/monitor/watch" && request.method() === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(
          envelope({ items: state.items, limits: { maxActive: 10, activeCount: state.items.length, addPerIpPerDay: 2, ttlDays: 30 } }),
        ),
      });
    }
    if (path === "/api/monitor/watch" && request.method() === "POST") {
      state.addCalls += 1;
      const body = request.postDataJSON() as { ingredient: string; frequency: string; weekday: number | null };
      expect(body).toEqual({ ingredient: "metformin", frequency: "weekly", weekday: 1 });
      if (state.items.length > 0) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(envelope({ item: ITEM, existing: true, limits: { maxActive: 10, addPerIpPerDay: 2, ttlDays: 30, activeCount: 1, addedToday: 1 } })),
        });
      }
      state.items.push(ITEM);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(
          envelope({
            item: { ...ITEM, ingredient: body.ingredient, frequency: body.frequency, weekday: body.weekday },
            existing: false,
            limits: { maxActive: 10, addPerIpPerDay: 2, ttlDays: 30, activeCount: 1, addedToday: 1 },
          }),
        ),
      });
    }
    if (path === "/api/monitor/reports/metformin") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(
          envelope({
            id: "metformin",
            latest: report,
            history: [
              { date: "2026-12-21", generatedAt: REPORT.generatedAt, callCount: 2, droppedCount: 1, skipped: false, providers: REPORT.providers },
              { date: "2026-12-20", generatedAt: "2026-12-20T23:05:00.000Z", callCount: 2, droppedCount: 0, skipped: false, providers: REPORT.providers },
            ],
          }),
        ),
      });
    }
    if (path === "/api/monitor/reports/metformin/2026-12-21") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(envelope(REPORT)) });
    }
    return route.fulfill({
      status: 404,
      contentType: "application/json",
      body: JSON.stringify({ ...envelope(null), error: "Report not found", status: 404, errorCode: "REPORT_NOT_FOUND" }),
    });
  });
}

test("monitor page shows notice, watch list, add form limits and a cited report", async ({ page }) => {
  const state = { items: [] as unknown[], addCalls: 0 };
  await mockWorker(page, state);
  await page.goto("/#/monitor");

  await expect(page.getByTestId("monitor-page")).toBeVisible();
  await expect(page.getByTestId("monitor-page-notice")).toContainText("AI summary from cited sources");
  await expect(page.getByTestId("monitor-limits")).toContainText("up to 10 active items");
  await expect(page.getByTestId("monitor-empty")).toBeVisible();

  // Field validation before any request.
  await page.getByTestId("monitor-add").click();
  await expect(page.getByTestId("monitor-form-error")).toBeVisible();
  expect(state.addCalls).toBe(0);

  await expect(page.getByTestId("monitor-schedule")).toHaveText("Daily at 06:00 Bangkok time");

  // Add a weekly item.
  await page.getByLabel("Drug name or ingredient").fill("metformin");
  await page.getByLabel("Weekly").check();
  await page.getByLabel("Day of the week").selectOption({ label: "Monday" });
  await page.getByTestId("monitor-add").click();
  await expect(page.getByTestId("monitor-item")).toBeVisible();
  await expect(page.getByTestId("monitor-item")).toContainText("metformin");
  await expect(page.getByTestId("monitor-item")).toContainText("Weekly on Monday at 06:00 Bangkok time");
  expect(state.addCalls).toBe(1);

  // Report view: four sections, provider lines and source badges with safe links.
  await expect(page.getByTestId("monitor-report")).toBeVisible();
  await expect(page.getByTestId("monitor-notice")).toContainText("AI summary from cited sources");
  await expect(page.getByTestId("monitor-providers")).toContainText("Research: gemini (gemini-test)");
  await expect(page.getByTestId("monitor-providers")).toContainText("Writer: typhoon (typhoon-test)");
  await expect(page.getByTestId("monitor-section-marketTrend")).toContainText("25%");
  await expect(page.getByTestId("monitor-section-marketTrend")).toContainText("Official");
  await expect(page.getByTestId("monitor-section-marketTrend")).toContainText("Web");
  const link = page.getByTestId("monitor-section-marketTrend").getByRole("link", { name: "Metformin market news" });
  await expect(link).toHaveAttribute("href", "https://news.example.test/metformin");
  await expect(page.getByTestId("monitor-section-patentTrend")).toContainText("No verified items");
  await expect(page.getByTestId("monitor-history")).toContainText("Report history");
});

test("monitor page renders report text as text, never as HTML", async ({ page }) => {
  const item = REPORT.sections.marketTrend[0];
  const report = { ...REPORT, sections: { ...REPORT.sections, marketTrend: [{ ...item, textEn: "<script>Report text</script>" }] } };
  await mockWorker(page, { items: [ITEM], addCalls: 0 }, report);
  await page.goto("/#/monitor");
  await page.getByTestId("monitor-view-report").click();
  await expect(page.getByTestId("monitor-report")).toBeVisible();
  await expect(page.getByTestId("monitor-section-marketTrend")).toContainText("<script>Report text</script>");
  expect(await page.locator("[data-testid='monitor-report'] script").count()).toBe(0);
  await expect(page.getByTestId("monitor-report-date")).toContainText("2026");
});

for (const width of [1920, 1366, 390]) {
  test(`monitor navigation and layout at ${width}px in EN and TH`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await mockWorker(page, { items: [ITEM], addCalls: 0 });
    await page.goto("/#/");
    if (width < 900) await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("link", { name: "Monitor", exact: true }).click();
    await expect(page).toHaveURL(/#\/monitor$/);
    await expect(page.getByRole("link", { name: "Monitor", exact: true })).toHaveAttribute("aria-current", "page");
    await page.getByTestId("monitor-view-report").click();
    await expect(page.getByTestId("monitor-report")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: testInfo.outputPath("en.png"), fullPage: true });

    await page.getByRole("button", { name: "ไทย", exact: true }).click();
    if (width < 900) await page.getByRole("button", { name: "เปิดเมนู" }).click();
    await expect(page.getByRole("link", { name: "ติดตาม", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.getByTestId("monitor-item")).toContainText("ทุกวันจันทร์ เวลา 06:00 น. ตามเวลาไทย");
    await expect(page.getByTestId("monitor-section-marketTrend")).toContainText("ปริมาณการใช้เมทฟอร์มิน");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: testInfo.outputPath("th.png"), fullPage: true });
  });
}