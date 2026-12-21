import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Route } from "@playwright/test";

// LIVE-3c: claim-to-passage locator page (#/passages). Written for the Main to run.
// All EPO requests are mocked; the paste path never touches the network.

const CLAIM =
  "A water filter cartridge comprising a cylindrical housing, a porous ceramic core disposed within the housing, and a threaded connector at an inlet end.";

const PASTED = [
  "Claims",
  "1. A water filter cartridge comprising a cylindrical housing and a porous ceramic core.",
  "",
  "Description",
  "[0001] A water filter cartridge has a cylindrical housing holding a porous ceramic core.",
  "[0002] The porous ceramic core has a pore size between 0.5 and 5 micrometres.",
  "[0003] Packaging uses recycled cardboard and a printed leaflet.",
].join("\n");

// PassageLocator keeps the top 10 ranked passages (TOP_K = 10). The paste fixture has
// 1 claim + 3 description paragraphs = 4 passages, so all 4 are ranked and shown.
const PASTED_ROW_COUNT = 4;
// The fetch fixture has 2 claims + 2 description paragraphs = 4 passages, below TOP_K,
// so all 4 are ranked and shown.
const FETCHED_ROW_COUNT = 4;

const NOTICE =
  "Lexical ranking only (BM25), a reduced form of the published selector; it does not assess novelty, infringement or freedom to operate. Qualified counsel decides.";

const claimsData = {
  requested: "US8617595",
  used: "EP2821418B1",
  usedReason: "US8617595 has no claims full text; using EP B family member EP2821418B1.",
  kind: "claims",
  paragraphs: [
    "1. A compound of formula (I) or a pharmaceutically acceptable salt thereof.",
    "2. A pharmaceutical composition comprising the compound of claim 1 and a carrier.",
  ],
  text: "1. A compound of formula (I) or a pharmaceutically acceptable salt thereof.\n\n2. A pharmaceutical composition comprising the compound of claim 1 and a carrier.",
  claimCount: 2,
};

const descriptionData = {
  requested: "US8617595",
  used: "EP2821418B1",
  usedReason: "US8617595 has no description full text; using EP B family member EP2821418B1.",
  kind: "description",
  paragraphs: [
    "[0001] The present invention relates to substituted pyrazolo compounds.",
    "[0002] The compounds are useful as kinase inhibitors.",
  ],
  text: "[0001] The present invention relates to substituted pyrazolo compounds.\n\n[0002] The compounds are useful as kinase inhibitors.",
};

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

async function installEpoMocks(page: Page, mode: "ok" | "error" = "ok") {
  await page.route("**/api/epo/**", async (route) => {
    const url = route.request().url();
    if (mode === "error") {
      return fulfillJson(route, {
        data: null,
        source: "EPO OPS (Market Window API)",
        url,
        fetchedAt: "2026-12-20T10:00:00.000Z",
        error: "patent text service not configured",
      });
    }
    if (url.includes("/api/epo/claims/")) {
      return fulfillJson(route, {
        data: claimsData,
        source: "EPO Open Patent Services (OPS v3.2)",
        url: "https://ops.epo.org/3.2/rest-services/published-data/publication/docdb/EP.2821418.B1/claims",
        fetchedAt: "2026-12-20T10:00:00.000Z",
      });
    }
    if (url.includes("/api/epo/description/")) {
      return fulfillJson(route, {
        data: descriptionData,
        source: "EPO Open Patent Services (OPS v3.2)",
        url: "https://ops.epo.org/3.2/rest-services/published-data/publication/docdb/EP.2821418.B1/description",
        fetchedAt: "2026-12-20T10:00:00.000Z",
      });
    }
    return fulfillJson(route, { error: "no mock" }, 404);
  });
}

async function runPasteFlow(page: Page) {
  await page.getByLabel("Claim text", { exact: true }).fill(CLAIM);
  await page.getByLabel("Patent text", { exact: true }).fill(PASTED);
  await page.getByRole("button", { name: "Use pasted text" }).click();
}

test("paste flow ranks passages, highlights terms and labels every row unverified", async ({ page }) => {
  await page.goto("/?lang=en&theme=light#/passages");
  await runPasteFlow(page);

  const rows = page.getByTestId("psg-row");
  await expect(rows).toHaveCount(PASTED_ROW_COUNT);
  await expect(rows.first()).toContainText("Unverified candidate");
  for (const row of await rows.all()) {
    await expect(row).toContainText("Unverified candidate");
  }
  await expect(page.getByTestId("psg-table")).toContainText("[0001]");
  await expect(page.getByRole("region", { name: /Ranked passage table/ })).toBeVisible();
  const marks = await page.locator("mark").allTextContents();
  expect(marks.length).toBeGreaterThan(0);
  // BM25 keeps stopwords, so the first highlighted token can be "A"; require key claim terms too.
  expect(marks.some((text) => /^(porous|ceramic|water|filter|cartridge)$/i.test(text))).toBe(true);
  await expect(page.locator(".psg-source-line")).toContainText("Pasted patent text");
  await expect(page.locator(".psg-notice")).toHaveText(NOTICE);
  // The excerpt keeps the source text; highlights only wrap matched tokens.
  await expect(page.locator(".psg-passage").first()).toContainText("cylindrical housing");
});

test("fetch flow calls the EPO routes and shows the document actually used", async ({ page }) => {
  await installEpoMocks(page, "ok");
  await page.goto("/?lang=en&theme=light#/passages");
  await page.getByLabel("Claim text", { exact: true }).fill("A compound of formula (I) for a pharmaceutical composition.");
  await page.getByLabel("Publication number", { exact: true }).fill("US8617595");
  await page.getByRole("button", { name: "Fetch and rank" }).click();

  await expect(page.getByTestId("psg-row")).toHaveCount(FETCHED_ROW_COUNT);
  const sourceLine = page.locator(".psg-source-line");
  await expect(sourceLine).toContainText("EP2821418B1");
  await expect(sourceLine).toContainText("US8617595");
  await expect(sourceLine).toContainText("Fetched");
  await expect(page.getByTestId("psg-table")).toContainText("Unverified candidate");
  await expect(page.getByTestId("psg-table")).toContainText("Claim 1");
  expect(await page.locator("mark").count()).toBeGreaterThan(0);
});

test("EPO error shows the envelope notice and the paste option still works", async ({ page }) => {
  await installEpoMocks(page, "error");
  await page.goto("/?lang=en&theme=light#/passages");
  await page.getByLabel("Claim text", { exact: true }).fill(CLAIM);
  await page.getByLabel("Publication number", { exact: true }).fill("EP2821418B1");
  await page.getByRole("button", { name: "Fetch and rank" }).click();

  await expect(page.getByRole("alert")).toContainText("patent text service not configured");
  await expect(page.getByLabel("Patent text", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Patent text", { exact: true })).toBeEditable();
  await expect(page.locator(".psg-fallback")).toBeVisible();

  await page.getByLabel("Patent text", { exact: true }).fill(PASTED);
  await page.getByRole("button", { name: "Use pasted text" }).click();
  await expect(page.getByTestId("psg-row")).toHaveCount(PASTED_ROW_COUNT);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.locator(".psg-source-line")).toContainText("Pasted patent text");
});

test("Thai page uses professional terms and no banned separator glyphs", async ({ page }) => {
  await page.goto("/?lang=th&theme=light#/passages");
  await page.getByLabel("ข้อความข้อถือสิทธิ", { exact: true }).fill(CLAIM);
  await page.getByLabel("ข้อความสิทธิบัตร", { exact: true }).fill(PASTED);
  await page.getByRole("button", { name: "ใช้ข้อความที่วาง" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText("ข้อถือสิทธิ");
  await expect(page.locator("#psg-results-h")).toHaveText("ย่อหน้าที่อาจเกี่ยวข้องซึ่งจัดอันดับแล้ว");
  await expect(page.locator(".psg-notice")).toContainText("สิทธิบัตร");
  await expect(page.getByTestId("psg-row").first()).toContainText("ยังไม่ตรวจสอบ");
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/[·•—–]/);
});

test("390 px layout has no horizontal page scroll and the table scrolls in its region", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?lang=en&theme=light#/passages");
  await runPasteFlow(page);
  await expect(page.getByTestId("psg-row")).toHaveCount(PASTED_ROW_COUNT);

  const overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    view: window.innerWidth,
  }));
  expect(overflow.doc).toBeLessThanOrEqual(overflow.view + 1);
  expect(overflow.body).toBeLessThanOrEqual(overflow.view + 1);

  const wrapper = page.getByTestId("psg-tablewrap");
  await expect(wrapper).toHaveAttribute("tabindex", "0");
  await expect(wrapper).toHaveAttribute("aria-label", /.+/);
  await wrapper.focus();
  await page.keyboard.press("End");
  await expect.poll(() => wrapper.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
});

for (const lang of ["en", "th"]) {
  test(`axe WCAG 2.2 AA with ranked results (${lang})`, async ({ page }) => {
    await page.goto(`/?lang=${lang}&theme=light#/passages`);
    if (lang === "en") {
      await runPasteFlow(page);
    } else {
      await page.getByLabel("ข้อความข้อถือสิทธิ", { exact: true }).fill(CLAIM);
      await page.getByLabel("ข้อความสิทธิบัตร", { exact: true }).fill(PASTED);
      await page.getByRole("button", { name: "ใช้ข้อความที่วาง" }).click();
    }
    await expect(page.getByTestId("psg-row")).toHaveCount(PASTED_ROW_COUNT);
    await page.evaluate(() => document.fonts.ready);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    const summary = results.violations.map(
      (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
    );
    expect(summary, summary.join("\n")).toEqual([]);
  });
}
