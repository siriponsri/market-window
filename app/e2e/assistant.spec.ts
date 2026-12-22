import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page, type Route } from "@playwright/test";

// LIVE-5 BYOK assistant panel. Every data source and openrouter.ai is mocked with fixtures;
// no real model call and no real key. Written for the Main to run; do not run from the executor lane.

const here = dirname(fileURLToPath(import.meta.url));
const fixtureDir = join(here, "../tests/live/fixtures");
const fixture = (name: string) => JSON.parse(readFileSync(join(fixtureDir, name), "utf8"));

const approximateMetformin = fixture("rxnav-approximate-metformin.json");
const propertiesMetformin = fixture("rxnav-properties-metformin.json");
const orangeMetformin = fixture("openfda-orangebook-metformin.json");
const finalPackage = fixture("nhs-package-finalised.json");
const provisionalPackage = fixture("nhs-package-provisional.json");
const finalSql = fixture("nhs-sql-final-metformin.json");
const fieldsFinal = fixture("nhs-fields-final.json");
const fieldsUnitDose = fixture("nhs-fields-unitdose.json");

const TEST_KEY = "sk-or-e2e-test-key";
const REMEMBER_STORAGE_KEY = "mw-openrouter-key";
const MODELS_BODY = {
  data: [
    { id: "zeta/unrelated-model", name: "Zeta Unrelated", context_length: 8192 },
    { id: "anthropic/claude-haiku-5.5", name: "Claude Haiku 5.5", context_length: 1000000 },
    { id: "z-ai/glm-5.3-flash", name: "GLM 5.3 Flash", context_length: 1048576 },
    { id: "openai/gpt-4o-mini", name: "GPT-4o mini", context_length: 128000 },
  ],
};

interface OpenRouterCall {
  url: string;
  method: string;
  authorization: string | null;
  body: string;
}

interface OpenRouterState {
  mode: "ok" | "unauthorized";
  answer: string;
  calls: OpenRouterCall[];
}

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "authorization, content-type, accept",
};

async function fulfillJson(route: Route, body: unknown, status = 200, headers: Record<string, string> = {}) {
  await route.fulfill({
    status,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

async function installLiveMocks(page: Page): Promise<void> {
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
    if (path.endsWith("/approximateTerm.json")) return fulfillJson(route, approximateMetformin);
    if (/\/rxcui\/6809\/properties\.json$/.test(path)) return fulfillJson(route, propertiesMetformin);
    return fulfillJson(route, { error: "No RxNav mock" }, 404);
  });

  await page.route("https://api.fda.gov/**", async (route) => {
    const results = structuredClone(orangeMetformin.results);
    await fulfillJson(route, {
      meta: { last_updated: "2026-12-18", results: { skip: 0, limit: results.length, total: results.length } },
      results,
    });
  });

  await page.route("https://clinicaltrials.gov/**", async (route) => {
    const studies = [
      {
        protocolSection: {
          identificationModule: { nctId: "NCT09999999", briefTitle: "A recruiting study of metformin" },
          statusModule: {
            overallStatus: "RECRUITING",
            startDateStruct: { date: "2026-01-15" },
            lastUpdatePostDateStruct: { date: "2026-12-01" },
          },
          sponsorCollaboratorsModule: { leadSponsor: { name: "Example Sponsor" } },
          designModule: { phases: ["PHASE3"] },
        },
      },
    ];
    await fulfillJson(route, { studies, totalCount: studies.length });
  });

  // The build targets the fixed fake Worker origin; keep the mounted e-GP section offline here.
  await page.route("https://api.example.test/**", (route) =>
    fulfillJson(route, { data: null, source: "Market Window API", url: route.request().url(), error: "No mock" }, 404),
  );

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

  await page.route("https://opendata.nhsbsa.net/**", async (route) => {
    const url = new URL(route.request().url());
    const action = url.pathname.split("/").pop();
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
}

async function installOpenRouterMocks(page: Page): Promise<OpenRouterState> {
  const state: OpenRouterState = {
    mode: "ok",
    answer: "Patent 1111111 expires on 24 Aug 2031 [F1]. Unknown [F99]. <img src=x onerror=alert(1)>",
    calls: [],
  };

  await page.route("https://openrouter.ai/**", async (route) => {
    const request = route.request();
    const method = request.method();
    if (method === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders, body: "" });
      return;
    }
    const url = request.url();
    state.calls.push({
      url,
      method,
      authorization: request.headers()["authorization"] ?? null,
      body: request.postData() ?? "",
    });
    if (url === "https://openrouter.ai/api/v1/models" && method === "GET") {
      await route.fulfill({ status: 200, headers: { "content-type": "application/json", ...corsHeaders }, body: JSON.stringify(MODELS_BODY) });
      return;
    }
    if (url === "https://openrouter.ai/api/v1/chat/completions" && method === "POST") {
      if (state.mode === "unauthorized") {
        await route.fulfill({
          status: 401,
          headers: { "content-type": "application/json", ...corsHeaders },
          body: JSON.stringify({ error: { message: "No auth credentials found" } }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        headers: { "content-type": "application/json", ...corsHeaders },
        body: JSON.stringify({
          model: "anthropic/claude-haiku-5.5",
          choices: [{ message: { role: "assistant", content: state.answer } }],
        }),
      });
      return;
    }
    await route.fulfill({ status: 404, headers: corsHeaders, body: JSON.stringify({ error: "No OpenRouter mock" }) });
  });

  return state;
}

async function openPanel(page: Page) {
  await page.goto("/#/live/metformin");
  await page.locator("details.live-ask > summary").click();
  await expect(page.getByTestId("live-facts")).toBeVisible();
  const panel = page.getByTestId("live-assistant");
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Ask about this record" })).toBeVisible();
  return panel;
}

test("assistant panel shows notice, asks with the user key and renders citations as links", async ({ page }) => {
  await installLiveMocks(page);
  const openrouter = await installOpenRouterMocks(page);
  const panel = await openPanel(page);

  // Clear notice before first use, key input is a password field with autocomplete off.
  await expect(panel.getByTestId("assistant-notice")).toHaveText(
    "Your question and the facts listed below are sent to OpenRouter and the model provider you choose, using your key and your credit. Market Window never receives your key.",
  );
  const keyInput = panel.getByTestId("assistant-key");
  await expect(keyInput).toHaveAttribute("type", "password");
  await expect(keyInput).toHaveAttribute("autocomplete", "off");
  await expect(panel.getByTestId("assistant-remember")).not.toBeChecked();
  expect(await page.evaluate((name) => localStorage.getItem(name), REMEMBER_STORAGE_KEY)).toBeNull();

  // Default model is the first available id from the preferred list, not the first listed model.
  const modelSelect = panel.getByTestId("assistant-model");
  await expect(modelSelect).toBeVisible();
  await expect(modelSelect).toHaveValue("anthropic/claude-haiku-5.5");
  const modelCall = openrouter.calls.find((call) => call.url === "https://openrouter.ai/api/v1/models");
  expect(modelCall?.authorization).toBeNull();

  // Facts list is collapsed by default and lists what will be sent.
  const facts = panel.getByTestId("assistant-facts");
  await expect(facts.locator("summary")).toContainText("Facts sent (");
  await expect(facts).toHaveJSProperty("open", false);
  await facts.locator("summary").click();
  await expect(facts).toContainText("GLUCOPHAGE");
  await expect(facts).toContainText("Source: openFDA Orange Book");

  // Ask: the key goes only in the Authorization header, never in the URL or the body.
  await keyInput.fill(TEST_KEY);
  await panel.getByTestId("assistant-question").fill("When does patent 1111111 expire?");
  await panel.getByTestId("assistant-ask").click();

  const answer = panel.getByTestId("assistant-answer");
  await expect(answer).toContainText("Patent 1111111 expires on 24 Aug 2031");
  const chatCall = openrouter.calls.find((call) => call.url.endsWith("/api/v1/chat/completions"));
  expect(chatCall).toBeTruthy();
  expect(chatCall?.url).toBe("https://openrouter.ai/api/v1/chat/completions");
  expect(chatCall?.authorization).toBe(`Bearer ${TEST_KEY}`);
  expect(chatCall?.url).not.toContain(TEST_KEY);
  expect(chatCall?.body).not.toContain(TEST_KEY);
  const chatBody = JSON.parse(chatCall?.body ?? "{}");
  expect(chatBody.model).toBe("anthropic/claude-haiku-5.5");
  expect(JSON.stringify(chatBody.messages)).toContain("When does patent 1111111 expire?");
  expect(JSON.stringify(chatBody.messages)).toContain("Patent 1111111");

  // Valid citation is a link to the fact's official URL; unknown id is plain text.
  const cite = answer.locator("a.ast-cite");
  await expect(cite).toHaveCount(1);
  await expect(cite).toHaveText("[F1]");
  await expect(cite).toHaveAttribute("href", /^https:\/\/api\.fda\.gov\//);
  await expect(answer).toContainText("[F99]");
  await expect(answer.locator("a")).toHaveCount(1);
  // Model HTML is escaped text, never markup.
  await expect(answer.locator("img")).toHaveCount(0);
  await expect(answer).toContainText("<img src=x onerror=alert(1)>");

  // Key was not persisted because Remember on this device stayed unticked.
  expect(await page.evaluate((name) => localStorage.getItem(name), REMEMBER_STORAGE_KEY)).toBeNull();

  // Choosing another model changes the model sent.
  await modelSelect.selectOption("z-ai/glm-5.3-flash");
  await panel.getByTestId("assistant-ask").click();
  await expect(answer).toContainText("Patent 1111111 expires on 24 Aug 2031");
  const lastChat = openrouter.calls.filter((call) => call.url.endsWith("/api/v1/chat/completions")).pop();
  expect(JSON.parse(lastChat?.body ?? "{}").model).toBe("z-ai/glm-5.3-flash");

  // Forget clears the key from the input.
  await panel.getByTestId("assistant-forget").click();
  await expect(keyInput).toHaveValue("");
});

test("remember on this device survives reload and forget clears storage", async ({ page }) => {
  await installLiveMocks(page);
  await installOpenRouterMocks(page);
  const panel = await openPanel(page);

  const keyInput = panel.getByTestId("assistant-key");
  await keyInput.fill(TEST_KEY);
  await panel.getByTestId("assistant-remember").check();
  expect(await page.evaluate((name) => localStorage.getItem(name), REMEMBER_STORAGE_KEY)).toBe(TEST_KEY);

  await page.reload();
  await page.locator("details.live-ask > summary").click();
  await expect(page.getByTestId("live-assistant")).toBeVisible();
  const reloaded = page.getByTestId("live-assistant");
  await expect(reloaded.getByTestId("assistant-key")).toHaveValue(TEST_KEY);
  await expect(reloaded.getByTestId("assistant-remember")).toBeChecked();

  await reloaded.getByTestId("assistant-forget").click();
  await expect(reloaded.getByTestId("assistant-key")).toHaveValue("");
  await expect(reloaded.getByTestId("assistant-remember")).not.toBeChecked();
  expect(await page.evaluate((name) => localStorage.getItem(name), REMEMBER_STORAGE_KEY)).toBeNull();
});

test("bad key shows a plain-language error and the rest of the page still works", async ({ page }) => {
  await installLiveMocks(page);
  const openrouter = await installOpenRouterMocks(page);
  openrouter.mode = "unauthorized";
  const panel = await openPanel(page);

  await expect(page.getByTestId("live-facts")).toContainText("GLUCOPHAGE");
  await panel.getByTestId("assistant-key").fill(TEST_KEY);
  await panel.getByTestId("assistant-question").fill("When does patent 1111111 expire?");
  await panel.getByTestId("assistant-ask").click();
  await expect(panel.getByTestId("assistant-error")).toContainText("401");
  await expect(panel.getByTestId("assistant-answer")).toHaveCount(0);
});

test("stop aborts a pending request", async ({ page }) => {
  await installLiveMocks(page);
  const openrouter = await installOpenRouterMocks(page);
  const calls = openrouter.calls;
  await page.route("https://openrouter.ai/api/v1/chat/completions", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders, body: "" });
      return;
    }
    calls.push({
      url: request.url(),
      method: request.method(),
      authorization: request.headers()["authorization"] ?? null,
      body: request.postData() ?? "",
    });
    // Hold the response long enough for the reader to press Stop.
    await new Promise((resolve) => setTimeout(resolve, 5000));
    await route.fulfill({
      status: 200,
      headers: { "content-type": "application/json", ...corsHeaders },
      body: JSON.stringify({ choices: [{ message: { content: "too late [F1]" } }] }),
    });
  });
  const panel = await openPanel(page);

  await panel.getByTestId("assistant-key").fill(TEST_KEY);
  await panel.getByTestId("assistant-question").fill("When does patent 1111111 expire?");
  await panel.getByTestId("assistant-ask").click();
  const stop = panel.getByTestId("assistant-stop");
  await expect(stop).toBeVisible();
  await stop.click();
  await expect(panel.getByTestId("assistant-error")).toContainText("The request was stopped.");
  await expect(panel.getByTestId("assistant-answer")).toHaveCount(0);
});
