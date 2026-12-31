import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page, type Route } from "@playwright/test";

// Live mode (D121, LIVE-2): every external request is fulfilled from the committed LIVE-1
// fixtures. The page fetches directly from the browser, so route interception replaces the
// public APIs; no test touches the network.

const here = dirname(fileURLToPath(import.meta.url));
const fixtureDir = join(here, "../tests/live/fixtures");
const fixture = (name: string) => JSON.parse(readFileSync(join(fixtureDir, name), "utf8"));

const approximateMetformin = fixture("rxnav-approximate-metformin.json");
const approximateEliquis = fixture("rxnav-approximate-eliquis.json");
const approximateNone = fixture("rxnav-approximate-none.json");
const propertiesMetformin = fixture("rxnav-properties-metformin.json");
const propertiesEliquis = fixture("rxnav-properties-eliquis.json");
const allRelatedEliquis = fixture("rxnav-allrelated-eliquis.json");
const orangeApixaban = fixture("openfda-orangebook-apixaban.json");
const orangeEliquis = fixture("openfda-orangebook-eliquis.json");
const orangeNone = fixture("openfda-orangebook-none.json");
const trialsApixaban = fixture("trials-apixaban.json");
const finalPackage = fixture("nhs-package-finalised.json");
const provisionalPackage = fixture("nhs-package-provisional.json");
const finalSql = fixture("nhs-sql-final-metformin.json");
const fieldsFinal = fixture("nhs-fields-final.json");
const fieldsUnitDose = fixture("nhs-fields-unitdose.json");

type Mode = "full" | "empty" | "ratelimit" | "long";

interface MockState {
  openfda: Mode;
  trials: Mode | "error";
  nhs: "full" | "empty" | "error";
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

function recruitingStudy(nctId = "NCT09999999") {
  return {
    protocolSection: {
      identificationModule: { nctId, briefTitle: "A recruiting study of apixaban" },
      statusModule: {
        overallStatus: "RECRUITING",
        startDateStruct: { date: "2026-01-15" },
        lastUpdatePostDateStruct: { date: "2026-12-01" },
      },
      sponsorCollaboratorsModule: { leadSponsor: { name: "Example Sponsor" } },
      designModule: { phases: ["PHASE3"] },
    },
  };
}

function orangeBody(mode: Mode): { status: number; body: unknown; headers?: Record<string, string> } {
  if (mode === "ratelimit") {
    return {
      status: 429,
      headers: { "retry-after": "30" },
      body: { error: { code: "TOO_MANY_REQUESTS", message: "Rate limit exceeded" } },
    };
  }
  if (mode === "empty") return { status: 404, body: orangeNone };
  const results = [
    ...structuredClone(orangeApixaban.results),
    ...structuredClone(orangeEliquis.results),
  ];
  if (mode === "long") {
    for (let index = 0; index < 14; index += 1) {
      const record = structuredClone(orangeApixaban.results[0]);
      const product = record.products[0];
      product.application_number = String(300000 + index);
      product.application_name = `SPONSOR ${index + 1}`;
      product.application_full_name = `Example Sponsor ${index + 1}`;
      product.application_type = "A";
      record.approval_date = "20210101";
      record.product_number = String(index + 1).padStart(3, "0");
      results.push(record);
    }
  }
  return {
    status: 200,
    body: {
      meta: {
        last_updated: "2026-12-18",
        results: { skip: 0, limit: results.length, total: mode === "long" ? results.length : 34 },
      },
      results,
    },
  };
}

function trialsBody(mode: Mode | "error"): { status: number; body: unknown; headers?: Record<string, string> } {
  if (mode === "error") {
    return { status: 500, body: { error: "trials upstream failed" } };
  }
  if (mode === "empty") return { status: 200, body: { studies: [], totalCount: 0 } };
  const studies: unknown[] = [...structuredClone(trialsApixaban.studies), recruitingStudy()];
  if (mode === "long") {
    for (let index = 0; index < 11; index += 1) {
      studies.push(recruitingStudy(`NCT8${String(index).padStart(7, "0")}`));
    }
  }
  return {
    status: 200,
    body: { studies, totalCount: mode === "long" ? studies.length : 12 },
  };
}

async function installLiveMocks(page: Page): Promise<MockState> {
  const state: MockState = { openfda: "full", trials: "full", nhs: "full" };

  // Freeze the page clock at the committed probe date so reporting lag and fetch times are stable.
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
      if (term === "metformin") return fulfillJson(route, approximateMetformin);
      if (term === "eliquis") return fulfillJson(route, approximateEliquis);
      if (term === "dual") {
        return fulfillJson(route, {
          approximateGroup: {
            inputTerm: "dual",
            candidate: [
              { rxcui: "6809", rank: "1", score: "10", name: "metformin", source: "RXNORM" },
              { rxcui: "1364436", rank: "2", score: "9", name: "Eliquis", source: "RXNORM" },
            ],
          },
        });
      }
      return fulfillJson(route, approximateNone);
    }
    const props = /\/rxcui\/([^/]+)\/properties\.json$/.exec(path);
    if (props) {
      const id = decodeURIComponent(props[1]);
      if (id === "6809") return fulfillJson(route, propertiesMetformin);
      if (id === "1364436") return fulfillJson(route, propertiesEliquis);
      if (["1364438", "1364439", "1364440"].includes(id)) {
        return fulfillJson(route, {
          properties: { rxcui: id, name: "Eliquis", tty: "BN", language: "ENG", suppress: "N" },
        });
      }
      return fulfillJson(route, { error: "Not found" }, 404);
    }
    const related = /\/rxcui\/([^/]+)\/allrelated\.json$/.exec(path);
    if (related) {
      const id = decodeURIComponent(related[1]);
      if (["1364436", "1364438", "1364439", "1364440"].includes(id)) {
        return fulfillJson(route, allRelatedEliquis);
      }
      return fulfillJson(route, { error: "Not found" }, 404);
    }
    return fulfillJson(route, { error: "No RxNav mock" }, 404);
  });

  await page.route("https://api.fda.gov/**", async (route) => {
    const reply = orangeBody(state.openfda);
    await fulfillJson(route, reply.body, reply.status, reply.headers);
  });

  await page.route("https://clinicaltrials.gov/**", async (route) => {
    const reply = trialsBody(state.trials);
    await fulfillJson(route, reply.body, reply.status, reply.headers);
  });

  // NHS SCMD: package metadata and field layouts come straight from fixtures. For each monthly
  // resource the SQL mock returns the fixture VMPs with that resource's own YEAR_MONTH so a
  // 24 month series can be charted and forecast.
  const periodByResource = new Map<string, string>();
  const finalResourceIds = new Set<string>();
  const collect = (pkg: any, isFinal: boolean) => {
    for (const resource of pkg.result.resources) {
      const match = /^SCMD_(?:FINAL|PROVISIONAL)_(\d{4})(\d{2})$/.exec(resource.name);
      if (!match) continue;
      periodByResource.set(resource.id, `${match[1]}-${match[2]}`);
      if (isFinal) finalResourceIds.add(resource.id);
    }
  };
  collect(finalPackage, true);
  collect(provisionalPackage, false);
  const baseRecords: any[] = finalSql.result.result.records;

  await page.route("https://api.example.test/**", (route) =>
    fulfillJson(route, { data: null, source: "Market Window API", url: route.request().url(), error: "No mock" }, 404),
  );

  await page.route("https://opendata.nhsbsa.net/**", async (route) => {
    const url = new URL(route.request().url());
    const action = url.pathname.split("/").pop();
    if (state.nhs === "error") {
      return fulfillJson(route, { success: false, error: { message: "NHS upstream failed" } }, 500);
    }
    if (action === "package_show") {
      const id = url.searchParams.get("id") ?? "";
      return fulfillJson(route, id.startsWith("finalised-") ? finalPackage : provisionalPackage);
    }
    if (action === "datastore_search") {
      const id = url.searchParams.get("resource_id") ?? "";
      return fulfillJson(route, finalResourceIds.has(id) ? fieldsFinal : fieldsUnitDose);
    }
    if (action === "datastore_search_sql") {
      const id = url.searchParams.get("resource_id") ?? "";
      const period = periodByResource.get(id) ?? "2026-10";
      if (state.nhs === "empty") return fulfillJson(route, { success: true, result: { result: { records: [], fields: [] } } });
      const monthIndex = Number(period.slice(0, 4)) * 12 + Number(period.slice(5, 7));
      const records = baseRecords.map((row, index) => {
        const drift = 1 + ((monthIndex - 24334) % 24) * 0.012;
        return {
          ...row,
          YEAR_MONTH: Number(period.replace("-", "")),
          QTY: Math.max(1, Math.round(Number(row.QTY) * drift + (index % 3) * 11)),
        };
      });
      return fulfillJson(route, { success: true, result: { result: { records, fields: [] } } });
    }
    return fulfillJson(route, { error: "No NHS mock" }, 404);
  });

  return state;
}

async function waitForLiveSections(page: Page) {
  for (const id of ["live-facts", "live-market", "live-competitors", "live-patents", "live-scientific", "live-next"]) {
    await expect(page.getByTestId(id)).toBeVisible();
  }
}

test("search, live dossier sections, reload and Back", async ({ page }) => {
  // The next expiry depends on today; the first listed patent (21 Nov 2026) has already expired here.
  await page.clock.setFixedTime(new Date("2026-12-20T10:00:00Z"));
  await installLiveMocks(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Find the drug to study");

  // One search on the Start page: prepared cases and live lookup in two groups. The top bar search is hidden there.
  await expect(page.locator("header.topbar").getByRole("searchbox", { name: "Type a drug name" })).toHaveCount(0);
  await page.locator("#home-q").fill("metformin");
  await page.locator("#home-results .rg").nth(1).getByRole("link", { name: /metformin/ }).first().click();

  await expect(page).toHaveURL(/#\/live\/metformin\?typed=metformin$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("metformin");
  await expect(page.getByTestId("live-facts")).toContainText("Live data");
  await expect(page.getByTestId("live-facts")).toContainText("Typed name: metformin");
  await expect(page.getByTestId("live-facts")).toContainText(/Newest fetch: 20 Dec 2026/);

  // Sections in the main design order.
  const headings = await page.locator(".live-page h2").allTextContents();
  expect(headings).toEqual([
    "Market: NHS England monthly issues",
    "Thai public-sector median prices",
    "Thai e-GP procurement awards",
    "Competitors: ANDA holders",
    "Patents and exclusivity",
    "Scientific: clinical trials",
    "Ask about this record",
    "Next steps",
  ]);

  await expect(page.getByTestId("live-facts")).toContainText("ELIQUIS");
  await expect(page.getByTestId("live-facts")).toContainText("NDA 202155");
  await expect(page.getByTestId("live-facts")).toContainText("Approved ANDA holders");
  await expect(page.getByTestId("live-facts")).toContainText("21 May 2027");
  await expect(page.getByTestId("live-facts")).toContainText("24 Aug 2031");
  await expect(page.getByTestId("live-facts")).toContainText("Recruiting trials");
  await expect(page.getByTestId("live-facts")).toContainText("1");

  // Source line: name, linked query URL and local fetch time.
  const source = page.getByTestId("live-market").locator(".live-source");
  await expect(source).toContainText("NHS England SCMD (NHSBSA)");
  await expect(source.getByRole("link", { name: "Query URL" })).toHaveAttribute("href", /opendata\.nhsbsa\.net/);
  await expect(source).toContainText(/Fetched 20 Dec 2026, \d{2}:\d{2}/);

  // Market: picker, chart, provisional and lag notes, research reference link.
  await expect(page.getByTestId("live-market").locator("select")).toBeVisible();
  await expect(page.getByTestId("live-market").locator("select option")).not.toHaveCount(0);
  await expect(page.getByTestId("live-market-chart")).toBeVisible();
  await expect(page.getByTestId("live-market")).toContainText("Latest month: Oct 2026");
  await expect(page.getByTestId("live-market")).toContainText("Provisional months (hatched)");
  await expect(page.getByTestId("live-market")).toContainText("Reporting lag to the fetch date: 2 months.");
  await expect(page.getByTestId("live-market").getByRole("link", { name: /Research model results/ })).toBeVisible();

  // Competitors: ANDA table with names, right-aligned dates and strengths.
  const competitors = page.getByTestId("live-competitors");
  await expect(competitors.locator("tbody tr")).toHaveCount(2);
  await expect(competitors).toContainText("MYLAN PHARMACEUTICALS INC");
  await expect(competitors).toContainText("ANDA 210128");
  await expect(competitors.locator("td.num").first()).toHaveText("11 Sep 2020");
  await expect(competitors.locator("tbody tr").filter({ hasText: "MYLAN PHARMACEUTICALS INC" })).toContainText("23 Dec 2019");
  await expect(competitors).toContainText("Showing 6 of 34");

  // Patents and exclusivity.
  const patents = page.getByTestId("live-patents");
  await expect(patents.locator("tbody tr").first()).toContainText("6967208");
  await expect(patents).toContainText("U-1200, U-1729, U-4179");
  await expect(patents).toContainText("21 Nov 2026");
  await expect(patents).toContainText("NPP");
  await expect(patents.getByRole("img", { name: /Expiry dates from/ })).toBeVisible();
  await expect(patents).toContainText("A patent list is not a freedom-to-operate opinion.");

  // Scientific: recruiting trial first, link, phase, status, sponsor, dates.
  const scientific = page.getByTestId("live-scientific");
  const firstTrial = scientific.locator("tbody tr").first();
  await expect(firstTrial).toContainText("NCT09999999");
  await expect(firstTrial.getByRole("link")).toHaveAttribute("href", "https://clinicaltrials.gov/study/NCT09999999");
  await expect(firstTrial).toContainText("Phase 3");
  await expect(firstTrial).toContainText("Recruiting");
  await expect(scientific).toContainText("Showing 6 of 12");

  // Next steps checklist and decision notice.
  const next = page.getByTestId("live-next");
  const checks = next.getByRole("checkbox");
  await expect(checks).toHaveCount(3);
  await checks.first().check();
  await expect(checks.first()).toBeChecked();
  await expect(next).toContainText("Verify patent family status");
  await expect(next).toContainText("Check Thai registration");
  await expect(next).toContainText("Ask counsel");
  await expect(next).toContainText("Decision support only.");

  // Reload keeps the live page and its typed name.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("metformin");
  await expect(page.getByTestId("live-facts")).toContainText("Typed name: metformin");
  await waitForLiveSections(page);
  await expect(page.getByTestId("live-facts")).toContainText("ELIQUIS");

  // Back returns to the Start page.
  await page.goBack();
  await expect(page).toHaveURL(/\/(\?.*)?$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Find the drug to study");
});

test("top bar search resolves a brand name to its ingredient", async ({ page }) => {
  await installLiveMocks(page);
  await page.goto("/#/replay");
  const topSearch = page.locator("header.topbar").getByRole("searchbox", { name: "Type a drug name" });
  await topSearch.fill("Eliquis");
  await page.locator("header.topbar").getByRole("button", { name: "Search", exact: true }).click();

  await expect(page).toHaveURL(/#\/live\/apixaban\?typed=Eliquis$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("apixaban");
  await expect(page.getByTestId("live-facts")).toContainText("Typed name: Eliquis");
  await waitForLiveSections(page);
  await expect(page.getByTestId("live-competitors").locator("tbody tr")).toHaveCount(2);
});

test("several matching ingredients show a short pick list", async ({ page }) => {
  await installLiveMocks(page);
  await page.goto("/");
  await page.locator("#home-q").fill("dual");
  const pick = page.locator("#home-results .rg").nth(1);
  await expect(pick).toBeVisible();
  const buttons = pick.getByRole("link");
  await expect(buttons).toHaveCount(2);
  await expect(buttons.nth(0)).toContainText("metformin");
  await expect(buttons.nth(1)).toContainText("apixaban");
  await buttons.nth(1).click();

  await expect(page).toHaveURL(/#\/live\/apixaban\?typed=dual$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("apixaban");
  await expect(page.getByTestId("live-facts")).toContainText("Typed name: dual");
});

test("empty states for every section", async ({ page }) => {
  const state = await installLiveMocks(page);
  state.openfda = "empty";
  state.trials = "empty";
  state.nhs = "empty";
  await page.goto("/#/live/apixaban?typed=Apixaban");

  await expect(page.getByTestId("live-facts")).toContainText("No Orange Book or trial records were found for this ingredient.");
  await expect(page.getByTestId("live-market")).toContainText("No NHS England SCMD VMP matches this ingredient.");
  await expect(page.getByTestId("live-competitors")).toContainText("No ANDA holders are listed in the Orange Book for this ingredient.");
  await expect(page.getByTestId("live-patents")).toContainText("No Orange Book patents are listed for this ingredient.");
  await expect(page.getByTestId("live-patents")).toContainText("No exclusivities are listed.");
  await expect(page.getByTestId("live-scientific")).toContainText("No clinical trials are listed for this ingredient.");
});

test("rate-limited and error envelopes render with a retry that recovers", async ({ page }) => {
  const state = await installLiveMocks(page);
  state.openfda = "ratelimit";
  state.trials = "error";
  state.nhs = "error";
  await page.goto("/#/live/apixaban?typed=Apixaban");

  // Orange Book sections show the 429 retry-after notice.
  for (const id of ["live-competitors", "live-patents"]) {
    const section = page.getByTestId(id);
    await expect(section.getByRole("alert")).toContainText("This source could not be loaded.");
    await expect(section.getByRole("alert")).toContainText("Rate limited. Try again in 30 s.");
    await expect(section.getByRole("button", { name: "Try again" })).toBeVisible();
  }
  await expect(page.getByTestId("live-facts").getByRole("alert").first()).toContainText("Rate limited. Try again in 30 s.");
  await expect(page.getByTestId("live-scientific").getByRole("alert")).toContainText("HTTP 500");
  await expect(page.getByTestId("live-market").getByRole("alert")).toBeVisible();

  // Recover: retry each failed section once the sources answer again.
  state.openfda = "full";
  state.trials = "full";
  state.nhs = "full";
  await page.getByTestId("live-competitors").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("live-competitors").locator("tbody tr")).toHaveCount(2);
  await expect(page.getByTestId("live-facts")).toContainText("ELIQUIS");
  await page.getByTestId("live-scientific").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("live-scientific").locator("tbody tr")).not.toHaveCount(0);
  await page.getByTestId("live-market").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("live-market-chart")).toBeVisible();
});

test("long tables sit behind named disclosures and print opens them", async ({ page }) => {
  const state = await installLiveMocks(page);
  state.openfda = "long";
  state.trials = "long";
  await page.goto("/#/live/apixaban?typed=Apixaban");

  const competitorsDetails = page.getByTestId("live-competitors-details");
  const trialsDetails = page.getByTestId("live-trials-details");
  await expect(competitorsDetails).toBeVisible();
  await expect(trialsDetails).toBeVisible();
  await expect(competitorsDetails.locator("summary")).toHaveText("Show 11 more rows");
  await expect(trialsDetails.locator("summary")).toHaveText("Show table (17 rows)");
  await expect(competitorsDetails).toHaveJSProperty("open", false);
  await expect(trialsDetails).toHaveJSProperty("open", false);
  await expect(competitorsDetails.locator("tbody")).not.toBeVisible();
  await expect(page.getByTestId("live-scientific").locator("tbody")).not.toBeVisible();

  // Print media opens every disclosure and restores the reader's closed state afterwards.
  await page.emulateMedia({ media: "print" });
  await expect(competitorsDetails).toHaveJSProperty("open", true);
  await expect(trialsDetails).toHaveJSProperty("open", true);
  await expect(competitorsDetails.locator("tbody")).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await expect(competitorsDetails).toHaveJSProperty("open", false);
  await expect(trialsDetails).toHaveJSProperty("open", false);
});
