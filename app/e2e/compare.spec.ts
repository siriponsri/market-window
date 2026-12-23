import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page, type Route } from "@playwright/test";

// "Why not just ask a chatbot?" page and answer checker (D122, LIVE-4).
// Every external request is fulfilled from committed fixtures; no test touches the network.

const here = dirname(fileURLToPath(import.meta.url));
const fixtureDir = join(here, "../tests/compare/fixtures");
const fixture = (name: string) => JSON.parse(readFileSync(join(fixtureDir, name), "utf8"));

const orangeMetformin = fixture("orangebook-metformin.json");
const orangePatent8617596 = fixture("orangebook-patent-8617596.json");
const orangeNotFound = fixture("orangebook-not-found.json");
const drugsfdaMetformin = fixture("drugsfda-metformin.json");
const trialsRecruiting = fixture("clinicaltrials-recruiting.json");
const trialsCompleted = fixture("clinicaltrials-completed.json");

const SAMPLE_ANSWER = [
  "Patents: US 8,617,595 B2 (expires 2029-03-15); US 8,617,596 (expires March 15, 2030); US 8,617,597; US 8,617,598 (expires 2031-01-01).",
  "Trials: NCT00000001, NCT00000002, NCT00000003.",
  "ANDA holders: TEVA PHARMS USA, Inc.; Not A Real Holder LLC",
].join("\n");

interface MockState {
  rateLimit: boolean;
}

async function fulfillJson(route: Route, body: unknown, status = 200, headers: Record<string, string> = {}) {
  await route.fulfill({
    status,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
      "access-control-expose-headers": "retry-after",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

async function installCompareMocks(page: Page): Promise<MockState> {
  const state: MockState = { rateLimit: false };

  // Freeze the clock so official fetch times are stable.
  await page.addInitScript(() => {
    const fixed = new Date("2026-12-20T10:00:00.000Z").getTime();
    const NativeDate = Date;
    class FixedDate extends NativeDate {
      constructor(...args: unknown[]) {
        if (args.length === 0) super(fixed);
        else super(...(args as ConstructorParameters<typeof Date>));
      }
      static now() {
        return fixed;
      }
    }
    (window as unknown as { Date: DateConstructor }).Date = FixedDate as unknown as DateConstructor;
  });

  await page.route("https://rxnav.nlm.nih.gov/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (path.endsWith("/approximateTerm.json")) {
      const term = (url.searchParams.get("term") ?? "").trim().toLowerCase();
      if (term === "metformin") {
        return fulfillJson(route, {
          approximateGroup: {
            inputTerm: "metformin",
            candidate: [{ rxcui: "6809", rank: "1", score: "10", name: "metformin", source: "RXNORM" }],
          },
        });
      }
      return fulfillJson(route, { approximateGroup: { inputTerm: term, candidate: [] } });
    }
    if (/\/rxcui\/6809\/properties\.json$/.test(path)) {
      return fulfillJson(route, {
        properties: { rxcui: "6809", name: "metformin", tty: "IN", language: "ENG", suppress: "N" },
      });
    }
    return fulfillJson(route, { error: "No RxNav mock" }, 404);
  });

  await page.route("https://api.fda.gov/**", async (route) => {
    if (state.rateLimit) {
      return fulfillJson(
        route,
        { error: { code: "TOO_MANY_REQUESTS", message: "Rate limit exceeded" } },
        429,
        { "retry-after": "30" },
      );
    }
    const url = new URL(route.request().url());
    const path = url.pathname;
    const search = url.searchParams.get("search") ?? "";
    if (path.endsWith("/orangebook.json")) {
      const patentMatch = /patents\.patent_number:"(\d+)"/.exec(search);
      if (patentMatch) {
        if (patentMatch[1] === "8617596") return fulfillJson(route, orangePatent8617596);
        return fulfillJson(route, orangeNotFound, 404);
      }
      return fulfillJson(route, orangeMetformin);
    }
    if (path.endsWith("/drugsfda.json")) return fulfillJson(route, drugsfdaMetformin);
    return fulfillJson(route, { error: "No openFDA mock" }, 404);
  });

  await page.route("https://clinicaltrials.gov/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (path.endsWith("/studies/NCT00000001")) return fulfillJson(route, trialsRecruiting);
    if (path.endsWith("/studies/NCT00000002")) return fulfillJson(route, trialsCompleted);
    return fulfillJson(route, { error: "not found" }, 404);
  });

  return state;
}

async function runSampleCheck(page: Page) {
  await page.getByLabel("Ingredient or brand name").fill("metformin");
  await page.getByRole("button", { name: "Resolve ingredient" }).click();
  await expect(page.locator(".cmp-resolved")).toContainText("RxCUI 6809");
  await page.getByLabel("Chatbot answer").fill(SAMPLE_ANSWER);
  await page.getByRole("button", { name: "Check against the official record" }).click();
  await expect(page.getByTestId("cmp-results")).toBeVisible();
}

async function axeViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  return results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(" | ")}`);
}

test("comparison table and measured block render from evidence in EN and TH", async ({ page }) => {
  await installCompareMocks(page);
  await page.goto("/#/compare");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Why not just ask a chatbot?");
  const navLink = page.locator("aside.sidenav").getByRole("link", { name: "Why not a chatbot?" });
  await expect(navLink).toBeVisible();
  await expect(navLink).toHaveAttribute("href", "#/compare");
  await expect(navLink).toHaveAttribute("aria-current", "page");
  await expect(page.locator("aside.sidenav").getByRole("link", { name: "Market Window" })).toBeVisible();

  const compare = page.getByTestId("cmp-compare");
  await expect(compare.locator("tbody tr")).toHaveCount(7);
  await expect(compare).toContainText("Orange Book patents with expiry");
  await expect(compare).toContainText("132 for the 20 study drugs");
  await expect(compare).toContainText("Neither model listed any patent for any of the 20 drugs");
  await expect(compare).toContainText("229 holder names for the 20 drugs");
  await expect(compare).toContainText("14.0% matched exactly");
  await expect(compare).toContainText("49.0% allowing spelling variants, post hoc");
  await expect(compare).toContainText("183 trials");
  await expect(compare).toContainText("Built (method measured against baselines in our forecasting study)");
  await expect(compare).toContainText("Built, reduced form");
  await expect(compare).toContainText("Thai context (median prices, e-GP awards)");

  const measured = page.getByTestId("cmp-measured");
  await expect(measured).toContainText("What we measured");
  await expect(measured).toContainText("Run date: 20 Dec 2026");
  await expect(measured).toContainText("Total OpenRouter spend: USD 0.240720 across 40 completed calls (planned 40).");
  await expect(measured).toContainText("132 listed patents, 229 normalised ANDA holder names and 183 recruiting trials.");
  await expect(measured).toContainText("Drugs tested (20)");
  await expect(measured).toContainText("aliskiren hemifumarate");
  await expect(measured.locator("tbody tr")).toHaveCount(6);

  const gptPatents = measured.locator("tbody tr").filter({ hasText: "openai/gpt-6.3-astra" }).filter({ hasText: "Orange Book patents" });
  await expect(gptPatents.locator("td")).toHaveText([
    "openai/gpt-6.3-astra",
    "Orange Book patents",
    "0",
    "20",
    "0",
    "0",
    "n/a",
    "0.0%",
  ]);
  const claudeHolders = measured.locator("tbody tr").filter({ hasText: "anthropic/claude-sonnet-5.5" }).filter({ hasText: "ANDA holders" });
  await expect(claudeHolders.locator("td")).toHaveText([
    "anthropic/claude-sonnet-5.5",
    "ANDA holders",
    "14",
    "6",
    "143",
    "20",
    "14.0%",
    "8.7%",
  ]);

  await expect(measured).toContainText("No fabricated patent or NCT number was observed, because none was stated.");
  await expect(measured).toContainText("consumer chatbots with web search were not tested");
  await expect(measured.locator(".cmp-limits li")).toHaveCount(7);
  await expect(measured.locator(".cmp-limits")).toContainText("export date is 18 Dec 2026");

  const base = "https://github.com/siriponsri/market-window/blob/product/live-1/docs/evidence/";
  await expect(measured.getByRole("link", { name: "Declaration" })).toHaveAttribute("href", `${base}H2H-CHATBOT-DECLARATION.md`);
  await expect(measured.getByRole("link", { name: "Results" })).toHaveAttribute("href", `${base}H2H-CHATBOT-RESULTS.md`);
  await expect(measured.getByRole("link", { name: "Full transcript" })).toHaveAttribute("href", `${base}h2h/TRANSCRIPT.md`);

  // Thai draft.
  await page.goto("/?lang=th&theme=light#/compare");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("ทำไมไม่ถามแชตบอทไปเลย");
  await expect(page.locator("aside.sidenav").getByRole("link", { name: "ทำไมไม่ถามแชตบอท" })).toBeVisible();
  await expect(page.locator("aside.sidenav .wordmark")).toHaveAttribute("aria-label", "Market Window");
  const compareTh = page.getByTestId("cmp-compare");
  await expect(compareTh.locator("tbody tr")).toHaveCount(7);
  await expect(compareTh).toContainText("สิทธิบัตร Orange Book พร้อมวันหมดอายุ");
  await expect(compareTh).toContainText("วัดเทียบกับแชตบอท (D122)");
  const measuredTh = page.getByTestId("cmp-measured");
  await expect(measuredTh.locator("h2")).toHaveText("สิ่งที่เราวัด");
  await expect(measuredTh).toContainText("วันที่ทดสอบ:");
  await expect(measuredTh).toContainText("ไม่ได้ทดสอบแชตบอทสำหรับผู้ใช้ทั่วไปที่ค้นเว็บได้");
  await expect(measuredTh.locator(".cmp-limits")).toContainText("ไม่อนุญาตให้ใช้เครื่องมือหรือค้นเว็บ");
  await expect(measuredTh.locator("tbody tr")).toHaveCount(6);
});

test("answer checker shows each status class with links and fetch times", async ({ page }) => {
  await installCompareMocks(page);
  await page.goto("/#/compare");
  await runSampleCheck(page);

  await expect(page.getByTestId("cmp-checker").locator(".cmp-extract")).toContainText(
    "4 patent numbers, 3 NCT numbers and 2 company names were read from the answer.",
  );
  const results = page.getByTestId("cmp-results");
  await expect(results.locator("tbody tr")).toHaveCount(11);

  await expect(results.locator('tr[data-kind="patent"][data-status="listed-this"]')).toHaveCount(2);
  const listed = results.locator('tr[data-kind="patent"][data-status="listed-this"]').filter({ hasText: "8617595" });
  await expect(listed).toContainText("Listed for this ingredient");
  await expect(listed.getByRole("link", { name: "Open official record" })).toHaveAttribute(
    "href",
    /api\.fda\.gov\/drug\/orangebook\.json\?search=.*products\.active_ingredients\.name/,
  );
  await expect(listed).toContainText("Fetched 20 Dec 2026");

  const other = results.locator('tr[data-kind="patent"][data-status="listed-other"]');
  await expect(other).toHaveCount(1);
  await expect(other).toContainText("Listed for another ingredient");
  await expect(other).toContainText("apixaban");
  await expect(other.getByRole("link", { name: "Open official record" })).toHaveAttribute("href", /patents\.patent_number/);

  const missingPatent = results.locator('tr[data-kind="patent"][data-status="not-found"]');
  await expect(missingPatent).toHaveCount(1);
  await expect(missingPatent).toContainText("Not in the Orange Book");

  const exact = results.locator('tr[data-kind="expiry"][data-status="exact"]');
  await expect(exact).toHaveCount(1);
  await expect(exact).toContainText("Exact match");
  await expect(exact).toContainText("15 Mar 2029");

  const different = results.locator('tr[data-kind="expiry"][data-status="different"]');
  await expect(different).toHaveCount(1);
  await expect(different).toContainText("Different");
  await expect(different).toContainText("31 Dec 2030");

  const recruiting = results.locator('tr[data-kind="trial"][data-status="recruiting-this"]');
  await expect(recruiting).toHaveCount(1);
  await expect(recruiting).toContainText("Recruiting with this ingredient");
  await expect(recruiting.getByRole("link", { name: "Open official record" })).toHaveAttribute(
    "href",
    "https://clinicaltrials.gov/study/NCT00000001",
  );

  const otherTrial = results.locator('tr[data-kind="trial"][data-status="exists-other"]');
  await expect(otherTrial).toHaveCount(1);
  await expect(otherTrial).toContainText("Exists but not recruiting or not this ingredient");
  await expect(otherTrial).toContainText("Completed");

  const missingTrial = results.locator('tr[data-kind="trial"][data-status="not-found"]');
  await expect(missingTrial).toHaveCount(1);
  await expect(missingTrial).toContainText("Not found");

  const matched = results.locator('tr[data-kind="company"][data-status="matched"]');
  await expect(matched).toHaveCount(1);
  await expect(matched).toContainText("Matched");
  await expect(matched).toContainText("TEVA PHARMS USA INC");
  await expect(matched.getByRole("link", { name: "Open official record" })).toHaveAttribute("href", /drugsfda\.json/);

  const notMatched = results.locator('tr[data-kind="company"][data-status="not-matched"]');
  await expect(notMatched).toHaveCount(1);
  await expect(notMatched).toContainText("Not matched");
  await expect(notMatched).toContainText("Not among the 1 approved ANDA sponsors for this ingredient.");

  // Every result row links to its official record and shows the fetch time.
  const rowCount = await results.locator("tbody tr").count();
  for (let index = 0; index < rowCount; index += 1) {
    const row = results.locator("tbody tr").nth(index);
    await expect(row.getByRole("link", { name: "Open official record" })).toHaveAttribute("href", /^https:\/\/(api\.fda\.gov|clinicaltrials\.gov)\//);
    await expect(row).toContainText("Fetched 20 Dec 2026");
  }
});

test("a 429 response shows the rate-limit notice and error rows", async ({ page }) => {
  const state = await installCompareMocks(page);
  state.rateLimit = true;
  await page.goto("/#/compare");

  await page.getByLabel("Ingredient or brand name").fill("metformin");
  await page.getByRole("button", { name: "Resolve ingredient" }).click();
  await expect(page.locator(".cmp-resolved")).toContainText("RxCUI 6809");
  await page.getByLabel("Chatbot answer").fill(
    "US 8,617,595 (expires 2029-03-15). NCT00000001.\nANDA holders: TEVA PHARMS USA, Inc.",
  );
  await page.getByRole("button", { name: "Check against the official record" }).click();

  const notices = page.getByTestId("cmp-notices");
  await expect(notices).toBeVisible();
  await expect(notices.locator(".live-error").first()).toContainText("This source could not be loaded.");
  await expect(notices.locator(".live-error").first()).toContainText("Rate limited. Try again in 30 s.");
  await expect(notices.locator(".live-error")).toHaveCount(2);

  const results = page.getByTestId("cmp-results");
  await expect(results.locator('tr[data-kind="patent"][data-status="error"]')).toContainText("Could not be checked");
  await expect(results.locator('tr[data-kind="company"][data-status="error"]')).toContainText("Could not be checked");
  await expect(results.locator('tr[data-kind="trial"][data-status="recruiting-this"]')).toHaveCount(1);
});

test("390px width has no horizontal page scroll in EN and TH, including checked results", async ({ page }) => {
  await installCompareMocks(page);
  await page.setViewportSize({ width: 390, height: 844 });

  for (const lang of ["en", "th"]) {
    await page.goto(`/?lang=${lang}&theme=light#/compare`);
    await page.locator("main h1").waitFor();
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${lang} static page overflows at 390px`).toBeLessThanOrEqual(1);
    await expect(page.getByTestId("cmp-compare").locator("table")).toBeVisible();
    await expect(page.getByTestId("cmp-measured").locator("table")).toBeVisible();
  }

  await page.goto("/?lang=en&theme=light#/compare");
  await runSampleCheck(page);
  const overflowWithResults = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflowWithResults).toBeLessThanOrEqual(1);
  await expect(page.getByTestId("cmp-results")).toBeVisible();
});

test("axe WCAG 2.2 AA: compare page in EN and TH, and with checked results", async ({ page }) => {
  await installCompareMocks(page);

  for (const lang of ["en", "th"]) {
    await page.goto(`/?lang=${lang}&theme=light#/compare`);
    await page.locator("main h1").waitFor();
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const summary = await axeViolations(page);
    expect(summary, summary.join("\n")).toEqual([]);
  }

  await page.goto("/?lang=en&theme=light#/compare");
  await runSampleCheck(page);
  await page.evaluate(async () => {
    await document.fonts.ready;
    // The button fades back from its disabled colours. Measure the settled state.
    await Promise.all([...document.querySelectorAll(".cmp-actions .btn")].flatMap((el) => el.getAnimations()).map((a) => a.finished));
  });
  const summaryWithResults = await axeViolations(page);
  expect(summaryWithResults, summaryWithResults.join("\n")).toEqual([]);
});
