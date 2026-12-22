import { expect, test, type Page } from "@playwright/test";
import paneFixture from "../../../data-pack/research/fixtures/FIXTURE-pane.json" with { type: "json" };
import { fixture, reader, productionDir, installedPins, releaseQuery } from "../../tests/research/fixtures.ts";
import { readResearch } from "../../src/lib/research/reader.ts";
import { auditRow, card, languages, openPane, redLines, url, value, withheld } from "./pane.ts";

test("sealed edition shows the S3 panel, W14, S5 and S7/S7b", async ({ page }, info) => {
  await openPane(page, url());
  await expect(page.getByTestId("rp-fixture")).toHaveCount(0);
  await expect(page.getByTestId("rp-header")).toHaveCount(0);
  await expect.soft(page.locator("main .meta")).toContainText(/Evidence as of.*3 Dec 2026/);
  await expect.soft(page.locator('.rail [aria-current="page"]')).toHaveAttribute("href", /\/research$/);
  await expect.soft(page.locator('.sidenav-groups [aria-current="page"]')).toHaveAttribute("href", "#/");

  for (const [field, number] of Object.entries({
    pairs: "304", origins: "8", ingredient_clusters: "38",
    difference: "-1,252,967", interval95_lower: "-2,113,051", interval95_upper: "-660,704",
  })) await value(page, "s3.paired." + field, number);
  const difference = card(page, "s3.paired.difference");
  await expect.soft(difference).toContainText("tablets");
  await expect.soft(difference).toContainText("REVISED_HISTORY_DIAGNOSTIC");
  await expect.soft(difference.locator(".rp-qual")).toHaveText("Forecast scope: current-release, England community dispensing");
  await expect.soft(difference.getByTestId("rp-limitation")).toContainText("difference in absolute tablet error");
  await expect.soft(card(page, "wf005.forecast.2027.point")).toHaveCount(0);

  await value(page, "w14.primary.admitted_pairs", "0");
  await withheld(page, "w14.primary.estimate", "NO_ADMITTED_MATURE_ARM_PAIRS");
  await expect.soft(card(page, "w14.primary.estimate")).toContainText("NOT_ESTIMABLE");

  await value(page, "s5.coverage_end", "2025-12-30");
  for (const [drug, count] of Object.entries({ amlodipine: 83, atorvastatin: 70, metformin: 172 })) {
    await value(page, `s5.${drug}.grant_count`, String(count));
    for (const review of ["claims", "term", "status"]) {
      await expect.soft(card(page, `s5.${drug}.review.${review}`)).toContainText("Not run");
    }
  }
  await expect.soft(card(page, "s6.human_validation")).toContainText("NOT_RUN");
  await value(page, "s7.verdict", "NO_LOCKABLE_CASES");
  await value(page, "s7b.verdict", "NO_LOCKABLE_CASES");
  await expect.soft(page.locator("body")).not.toContainText(redLines);
  await difference.screenshot({ path: info.outputPath("s3-paired-difference.png") });
});

test("WF005 declares both pins and separates case and general evidence", async ({ page }, info) => {
  await openPane(page, url("WF005"));
  const header = page.getByTestId("rp-header");
  await expect.soft(header).toContainText("WF005");
  await expect.soft(header).toContainText("SYNTHETIC-SPEC-WF005 v1");
  const identity = page.getByText("Spec and packet identity (SHA-256)", { exact: true });
  await identity.click();
  await expect.soft(page.locator(".rp-identity dd")).toHaveText([
    "bcd0abccfdb99e3518f5102e7c5a818ba105b489f0b3567056a38976c69be317",
    "95279d14c757b5ab5dcf773db6539a90c9c45984d7c0fcba202864afa8cc3691",
  ]);
  for (const [id, title] of [["wf005.forecast.2027.point", /^Case evidence/], ["s3.paired.pairs", /^General evidence/]] as const) {
    const group = page.locator(".rp-panel").filter({ has: card(page, id) }).getByRole("heading", { level: 2 });
    await expect.soft(group).toHaveText(title);
  }
  await value(page, "s3.paired.pairs", "304");
  await expect.soft(page.locator("body")).not.toContainText(redLines);
  await page.locator('section[aria-labelledby="rp-hdr-h"]').screenshot({ path: info.outputPath("wf005-binding.png") });
});

for (const variant of [
  { member: "manifest.json", tamper: false },
  { member: "sources.json", tamper: false },
  { member: "receipts.json", tamper: false },
  { member: "sources.json", tamper: true },
  { member: "receipts.json", tamper: true },
]) {
  test(`sealed reader withholds the edition for ${variant.tamper ? "altered" : "missing"} ${variant.member}`, async ({ page }, info) => {
    const member = new RegExp(`/research/[a-f0-9]{64}/${variant.member.replace(".", "\\.")}$`);
    await page.route(member, async (route) => {
      if (!variant.tamper) return route.fulfill({ status: 404, body: "" });
      const response = await route.fetch();
      expect(response.ok()).toBeTruthy();
      const altered = Buffer.from(await response.body());
      altered[altered.indexOf(0x3a)] = 0x3b; // Keep size fixed. The manifest digest must detect the substitution.
      await route.fulfill({ response, body: altered });
    });
    await page.goto(url());
    const reason = variant.member === "manifest.json"
      ? "Research evidence is not available in this build" : "The research edition could not be read";
    await expect(page.getByRole("heading", { name: reason })).toBeVisible();
    await expect(page.getByTestId("rp-value")).toHaveCount(0);
    await expect(page.getByTestId("rp-header")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText(redLines);
    await page.screenshot({ path: info.outputPath("withheld-edition.png") });
  });
}

test("leaf admission withholds unsupported enums, missing references and altered reference pins", async ({ page }) => {
  const bundle = fixture();
  const pane = await readResearch(bundle.read, bundle.pin, bundle.query, bundle.query.baseDigest);
  await replaceCurrentFixture(page, pane);
  await openPane(page, url(undefined, "current"));
  for (const [id, reason] of Object.entries({
    missing_source_locator: "exact source locator",
    missing_receipt_locator: "exact receipt locator",
    missing_receipt: "receipt is missing",
    tampered_source: "source is missing",
    tampered_receipt: "receipt is missing",
    unknown_enum: "outside the reviewed projection",
    unknown_status: "outside the reviewed projection",
    denied_synthetic: "outside the public admission boundary",
  })) await withheld(page, "fixture." + id, reason);
  await expect(page.locator("body")).not.toContainText("FIXTURE_DENIED_RAW_VALUE");
});

test("England scope requires each qualifier, and does not gate scenario values", async ({ page }) => {
  const original = paneFixture.pane.scopes[0];
  const performance = paneFixture.pane.fields.find((field) => field.id === "fixture.performance")!;
  const cases = [
    { id: "only-current", endpoint: "Current release", label: "forecast" },
    { id: "only-community", endpoint: "England community dispensing", label: "forecast" },
    { id: "both", endpoint: "Current release England community dispensing", label: "forecast" },
    { id: "scenario", endpoint: "England", label: "scenario" },
  ];
  const pane = {
    ...paneFixture.pane,
    fields: cases.map(({ id, label }) => ({ ...performance, id, label, scopeId: id })),
    scopes: cases.map(({ id, endpoint }) => ({ ...original, id, endpoint })),
  };
  await replaceCurrentFixture(page, pane);
  await openPane(page, url(undefined, "current"));
  for (const id of ["only-current", "only-community"]) {
    await withheld(page, id, "This record does not carry that scope");
    await expect.soft(card(page, id).getByTestId("rp-label")).not.toHaveText("Forecast", { timeout: 1200 });
    await expect.soft(auditRow(page, id).getByTestId("rp-label")).not.toHaveText("Forecast", { timeout: 1200 });
  }
  await value(page, "both", "-42");
  await expect(card(page, "both").locator(".rp-qual")).toContainText("current-release, England community dispensing");
  await value(page, "scenario", "-42");
  await expect(card(page, "scenario").locator(".rp-qual")).toHaveCount(0);
});

test("a stale WF005 reader response clears the header and withholds case values", async ({ page }, info) => {
  const query = { ...releaseQuery, binding: { ...releaseQuery.binding, packetSha256: "f".repeat(64) } };
  const stale = await readResearch(reader(productionDir), installedPins.research, query, query.baseDigest);
  expect(stale.bindingState).toBe("STALE");
  expect(stale.header).toBeNull();
  await replaceCurrentFixture(page, stale);
  await openPane(page, url("WF005", "current"));
  await expect(page.getByTestId("rp-stale")).toBeVisible();
  await expect(page.getByTestId("rp-header")).toHaveCount(0);
  await withheld(page, "wf005.forecast.2027.point", /binding differs/i);
  await value(page, "s3.paired.pairs", "304");
  await expect.soft(page.locator("body")).not.toContainText(redLines);
  await page.screenshot({ path: info.outputPath("wf005-stale.png") });
});

for (const lang of languages) {
  test(`closed evidence labels and defensive enum display, ${lang}`, async ({ page }) => {
    const seed = paneFixture.pane.fields[0];
    const examples = [
      { label: "observed", status: null, en: "Observed", th: "ข้อมูลที่ตรวจพบ" },
      { label: "forecast", status: null, en: "Forecast", th: "ผลพยากรณ์" },
      { label: "scenario", status: null, en: "Scenario", th: "กรณีสมมติ" },
      { label: "human-pending", status: null, en: "Awaiting review", th: "รอผู้รับผิดชอบตรวจ" },
      { label: "UNVERIFIED", status: "BLOCKED", en: "Unverified", th: "ยังไม่ยืนยัน" },
      { label: "future-label", status: "future-status", en: "Unverified", th: "ยังไม่ยืนยัน" },
      { label: "UNVERIFIED", status: "EXCLUDED", en: "Unverified", th: "ยังไม่ยืนยัน" },
    ];
    const fields = examples.map(({ label, status }, index) => ({
      ...seed, id: `fixture.enum.${index}`, label, status, value: null, scopeId: "fixture.case",
    }));
    await replaceCurrentFixture(page, { ...paneFixture.pane, fields });
    await openPane(page, url(undefined, "current", lang));
    for (const [index, labels] of examples.entries()) {
      const id = `fixture.enum.${index}`;
      await expect.soft(card(page, id).getByTestId("rp-label")).toHaveText(labels[lang]);
      await expect.soft(auditRow(page, id).getByTestId("rp-label")).toHaveText(labels[lang]);
    }
    const statuses = lang === "en"
      ? ["Blocked", "Not run", "Excluded"] : ["ติดข้อจำกัด", "ยังไม่ได้ดำเนินการ", "ไม่นำมาประเมิน"];
    for (const [index, status] of statuses.entries()) {
      const id = `fixture.enum.${index + 4}`;
      await expect.soft(card(page, id)).toContainText(status);
      await expect.soft(auditRow(page, id)).toContainText(status);
    }
  });
}

const windowGroups = [
  { total: 60, withheld: [] },
  { total: 61, withheld: [] },
  { total: 125, withheld: [1, 21, 120, 125] },
];

const windowCopy = {
  en: {
    showing: (shown: number, total: number) => `Showing ${shown} of ${total} fields in this group.`,
    withheld: (count: number) => `${count} of the fields not shown have a withheld value.`,
    more: (count: number) => `Show ${count} more fields`,
    all: (count: number) => `Show all ${count} fields`,
    fewer: "Show only the first 20 fields",
    audit: (shown: number) => `Rows follow the cards: ${shown} of 246 fields are listed. Use the buttons in each evidence group to list the rest. Printing includes every field.`,
  },
  th: {
    showing: (shown: number, total: number) => `กลุ่มนี้แสดง ${shown} จาก ${total} รายการ`,
    withheld: (count: number) => `รายการที่ยังไม่แสดงมี ${count} รายการที่งดแสดงค่า`,
    more: (count: number) => `แสดงเพิ่ม ${count} รายการ`,
    all: (count: number) => `แสดงทั้ง ${count} รายการ`,
    fewer: "แสดงเฉพาะ 20 รายการแรก",
    audit: (shown: number) => `แถวในตารางตามรายการที่แสดงในแต่ละกลุ่ม ขณะนี้แสดง ${shown} จาก 246 รายการ กดปุ่มในแต่ละกลุ่มเพื่อดูส่วนที่เหลือ การพิมพ์จะรวมทุกรายการ`,
  },
};

function windowFields(total: number, shown = total) {
  return Array.from({ length: shown }, (_, index) => `fixture.window.${total}.${index + 1}`);
}

async function expectWindowFields(page: Page, shown: number[]) {
  const ids = windowGroups.flatMap(({ total }, index) => windowFields(total, shown[index]));
  await expect(page.getByTestId("rp-item").locator(".rp-id")).toHaveText(ids);
  await expect(page.getByTestId("rp-audit-row").locator(".rp-id")).toHaveText(ids);
}

for (const lang of languages) {
  test(`group windows, withheld counts, keyboard focus and audit note, ${lang}`, async ({ page }) => {
    const seed = paneFixture.pane;
    const scope = seed.scopes[0];
    const observed = seed.fields[0];
    const blocked = seed.fields[2];
    await replaceCurrentFixture(page, {
      ...seed,
      scopes: windowGroups.map(({ total }) => ({ ...scope, id: `window-${total}`, endpoint: `Fictional ${total}-field group` })),
      fields: windowGroups.flatMap(({ total, withheld }) => windowFields(total).map((id, index) => ({
        ...(withheld.includes(index + 1) ? blocked : observed), id, scopeId: `window-${total}`,
      }))),
    });
    await openPane(page, url(undefined, "current", lang));

    const copy = windowCopy[lang];
    const group = (total: number) => page.getByRole("region", { name: `Fictional ${total}-field group` });
    const medium = group(61);
    const large = group(125);
    const status = large.getByRole("status");
    const more = large.getByRole("button", { name: copy.more(100), exact: true });
    const all = large.getByRole("button", { name: copy.all(125), exact: true });
    const fewer = large.getByRole("button", { name: copy.fewer, exact: true });
    const auditNote = page.locator(".rp-audit-note");

    await expectWindowFields(page, [60, 20, 20]);
    await expect(group(60).getByRole("status")).toHaveCount(0);
    await expect(medium.getByRole("status")).toHaveText(copy.showing(20, 61));
    await expect(status).toHaveText(`${copy.showing(20, 125)} ${copy.withheld(3)}`);
    await expect(large.getByTestId("rp-withheld")).toHaveCount(1);
    await expect(auditNote).toHaveText(copy.audit(100));

    await more.press("Enter");
    await expectWindowFields(page, [60, 20, 120]);
    await expect(large.getByRole("button", { name: copy.more(5), exact: true })).toBeFocused();
    await expect(status).toHaveText(`${copy.showing(120, 125)} ${copy.withheld(1)}`);
    await expect(auditNote).toHaveText(copy.audit(200));

    await page.keyboard.press("Tab");
    await expect(all).toBeFocused();
    await page.keyboard.press("Space");
    await expectWindowFields(page, [60, 20, 125]);
    await expect(fewer).toBeFocused();
    await expect(status).toHaveText(copy.showing(125, 125));
    await expect(auditNote).toHaveText(copy.audit(205));

    await medium.getByRole("button", { name: copy.more(41), exact: true }).press("Enter");
    await expectWindowFields(page, [60, 61, 125]);
    await expect(medium.getByRole("button", { name: copy.fewer, exact: true })).toBeFocused();
    await expect(auditNote).toHaveCount(0);

    await fewer.press("Enter");
    await expectWindowFields(page, [60, 61, 20]);
    await expect(all).toBeFocused();
    await expect(status).toHaveText(`${copy.showing(20, 125)} ${copy.withheld(3)}`);
    await expect(auditNote).toHaveText(copy.audit(141));
  });
}

function wf005PrintView(page: Page) {
  const cards = page.getByTestId("rp-item");
  const rows = page.getByTestId("rp-audit-row");
  const auditNote = page.locator(".rp-audit-note");
  const groups = [95, 107, 1048].map((total) => {
    const formatted = total.toLocaleString("en-US");
    return page.getByRole("region").filter({
      has: page.locator(".rp-more").filter({ hasText: new RegExp("Showing \\d[\\d,]* of " + formatted + " fields in this group\\.") }),
    });
  });

  async function expectCounts(total: number, groupCounts: number[]) {
    await expect(cards).toHaveCount(total, { timeout: 5_000 });
    await expect(rows).toHaveCount(total, { timeout: 5_000 });
    for (const [index, group] of groups.entries()) {
      await expect(group.getByTestId("rp-item")).toHaveCount(groupCounts[index], { timeout: 5_000 });
    }
  }

  async function expectPrint() {
    await expectCounts(1414, [95, 107, 1048]);
    await expect(cards.last()).toBeVisible();
    await expect(rows.last()).toBeVisible();
    await expect(auditNote).toHaveCount(0);
  }

  return { auditNote, groups, expectCounts, expectPrint };
}

test("WF005 print media opens every group and returning to screen restores the default window", async ({ page }) => {
  await openPane(page, url("WF005"));
  await expect(page.getByTestId("rp-header")).toContainText("WF005");
  const view = wf005PrintView(page);
  const withheldNotice = page.getByText("260 of the fields not shown have a withheld value.", { exact: false });

  await view.expectCounts(224, [20, 20, 20]);
  await expect(view.auditNote).toContainText("224 of 1,414 fields are listed");
  await expect(withheldNotice).toBeVisible();

  const started = performance.now();
  await page.emulateMedia({ media: "print" });
  await view.expectPrint();
  console.log("WF005 media entry: 1414 cards / 1414 rows in %d ms", Math.round(performance.now() - started));
  await expect(page.locator(".rp-more").first()).toBeHidden();

  await page.emulateMedia({ media: "screen" });
  // Chromium does not reliably dispatch the print media change on return to screen.
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await view.expectCounts(224, [20, 20, 20]);
  await expect(view.auditNote).toContainText("224 of 1,414 fields are listed");
  await expect(withheldNotice).toBeVisible();
});

test("WF005 beforeprint expands synchronously and repeated afterprint restores the expanded screen window", async ({ page }) => {
  await openPane(page, url("WF005"));
  const view = wf005PrintView(page);
  const largeGroup = view.groups[2];
  await largeGroup.getByRole("button", { name: "Show 100 more fields", exact: true }).press("Enter");
  await view.expectCounts(324, [20, 20, 120]);
  const notice = largeGroup.getByRole("status");
  await expect(notice).toContainText("Showing 120 of 1,048 fields in this group.");
  await expect(view.auditNote).toContainText("324 of 1,414 fields are listed");
  const screenNotice = (await notice.innerText()).trim();

  for (const cycle of [1, 2]) {
    const afterDispatch = await page.evaluate(() => {
      const started = performance.now();
      window.dispatchEvent(new Event("beforeprint"));
      const dispatchMs = Math.round(performance.now() - started);
      return {
        cards: document.querySelectorAll('[data-testid="rp-item"]').length,
        rows: document.querySelectorAll('[data-testid="rp-audit-row"]').length,
        dispatchMs,
      };
    });
    console.log("WF005 beforeprint cycle %d: %j", cycle, afterDispatch);
    expect(afterDispatch).toMatchObject({ cards: 1414, rows: 1414 });
    await view.expectPrint();

    const restoreStarted = performance.now();
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await view.expectCounts(324, [20, 20, 120]);
    await expect(notice).toHaveText(screenNotice);
    await expect(view.auditNote).toContainText("324 of 1,414 fields are listed");
    console.log("WF005 afterprint cycle %d: 324 cards / 324 rows in %d ms", cycle, Math.round(performance.now() - restoreStarted));
  }
});

test("WF005 fresh navigation with print media active shows every field", async ({ page }) => {
  await page.emulateMedia({ media: "print" });
  const started = performance.now();
  await openPane(page, url("WF005"));
  const view = wf005PrintView(page);
  await view.expectPrint();
  console.log("WF005 fresh print navigation: 1414 cards / 1414 rows in %d ms", Math.round(performance.now() - started));
});

// Feed synthetic or reader-derived responses into the built fixture module. The real
// route tests above keep the production bundle and its trusted pin unmodified.
async function replaceCurrentFixture(page: Page, pane: unknown) {
  await page.route(/\/assets\/FIXTURE-pane-[^/]+\.js$/, (route) => route.fulfill({
    contentType: "text/javascript",
    body: `export default ${JSON.stringify({ ...paneFixture, pane })};`,
  }));
}
