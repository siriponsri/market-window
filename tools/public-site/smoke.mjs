// Offline click-through test. No server, external requests or production writes.
import { createRequire } from "node:module";
import { readFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname, sep } from "node:path";
import assert from "node:assert/strict";
const { chromium } = createRequire(new URL("../../landing/package.json", import.meta.url))("@playwright/test");
const dir = resolve(process.argv[2]);
const shots = join(dirname(dir), "qa-" + dir.split(sep).at(-1));
await mkdir(shots, {recursive:true});
const headers = (await readFile(join(dir, "_headers"), "utf8")).split(/\n(?=\/)/);
const site = "https://market-window.example.test";
const api = "https://market-window-live-api.srihangpiboon-siri.workers.dev";
const browser = await chromium.launch({ executablePath: process.env.MW_CHROMIUM_EXECUTABLE || undefined });
try {
for (const width of [390, 1366, 1920]) for (const lang of ["th","en"]) {
  const height = width === 390 ? 844 : 900;
  const page = await browser.newPage({viewport:{width,height},locale:"en-US",serviceWorkers:"block",
    colorScheme: lang === "en" ? "dark" : "light",reducedMotion:"reduce"});
  page.setDefaultTimeout(10000);
  const errors = [];
  let watches = 0;
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{ if (m.type()==="error" && /Content Security Policy/i.test(m.text())) errors.push(m.text().slice(0,140)); });
  await page.route("**/*", async route=>{
    const u = new URL(route.request().url());
    if (u.origin === api && u.pathname === "/api/monitor/watch" && route.request().method()==="GET") {
      watches++;
      return route.fulfill({headers:{"Access-Control-Allow-Origin":site},json:{
        source:"Market Window monitor",url:u.href,fetchedAt:"2026-12-21T01:00:00Z",data:{items:[]}}});
    }
    if(u.origin!==site){errors.push(u.origin); return route.abort();}
    const path = resolve(dir, "."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));
    assert(path.startsWith(dir+sep));
    const rule = headers.find(s=>s.startsWith(u.pathname==="/" ? "/\n" : "/app/*\n"));
    const csp = rule.match(/Content-Security-Policy: (.+)/)[1];
    try {await route.fulfill({path,headers:{"Content-Security-Policy":csp}});}
    catch {errors.push(u.pathname);await route.abort();}
  });
  await page.goto(site+"/");
  await page.locator(".lang-toggle button").first().waitFor();
  if(lang==="en") await page.getByRole("button",{name:"EN",exact:true}).click();
  const capture=async name=>{
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.locator("html").getAttribute("lang"),lang);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
    await page.screenshot({path:join(shots,name+"-"+lang+"-"+width+".png")});
  };
  await capture("landing");
  await page.locator('a[href="/app/"]').nth([390,1366,1920].indexOf(width)).click();
  await page.waitForURL(site+"/app/");
  const link=page.locator('a[href="#/monitor"]').first();
  await link.waitFor();
  await page.locator("#live-start-h").waitFor();
  await page.locator("#prepared-h").waitFor();
  await capture("app");
  await link.click();
  await page.getByTestId("monitor-page").waitFor();
  await page.waitForURL(site+"/app/#/monitor");
  await page.waitForLoadState("networkidle");
  await capture("monitor");
  assert(watches>0,JSON.stringify(errors));
  assert.deepEqual(errors,[]);
  console.log("PASS",lang,width,height);
  await page.close();
}
} finally {await browser.close();}
