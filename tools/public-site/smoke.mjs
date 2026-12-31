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
    const scope = u.pathname==="/" ? "/" : u.pathname.startsWith("/manual/") ? "/manual/*" : "/app/*";
    const rule = headers.find(s=>s.startsWith(scope+"\n"));
    const csp = rule.match(/Content-Security-Policy: (.+)/)[1];
    try {await route.fulfill({path,headers:{"Content-Security-Policy":csp}});}
    catch {errors.push(u.pathname);await route.abort();}
  });
  await page.addInitScript(() => sessionStorage.setItem("mw-tour-seen-v1", "1"));
  await page.goto(site+"/");
  await page.locator(".lang-toggle button").first().waitFor();
  assert.equal(await page.locator("html").getAttribute("lang"),"en");
  if(lang==="th") await page.locator(".lang-toggle button").filter({hasText:/ไทย/}).first().click();
  const capture=async name=>{
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.locator("html").getAttribute("lang"),lang);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
    await page.screenshot({path:join(shots,name+"-"+lang+"-"+width+".png")});
  };
  await capture("landing");
  await page.goto(site+"/manual/");
  await page.locator("#manual-root.manual-ready").waitFor();
  const note = page.locator("#step-2 .manual-points button").nth(1);
  await note.click();
  assert.equal(await note.getAttribute("aria-pressed"),"true");
  await capture("manual");
  await page.goto(site+"/");
  await page.locator('a[href="/app/"]').nth([390,1366,1920].indexOf(width)).click();
  await page.waitForURL(site+"/app/");
  const link=page.locator('a[href="#/monitor"]').first();
  await page.locator("#rank-h").waitFor();
  await page.locator("#sample-h").waitFor();
  await capture("app");
  // Phones keep the navigation in a drawer.
  if(!(await link.isVisible())) await page.locator('[aria-controls="sidenav"]').click();
  await link.click();
  await page.getByTestId("monitor-page").waitFor();
  await page.waitForURL(site+"/app/#/monitor");
  await page.waitForLoadState("networkidle");
  await capture("monitor");
  await page.goto(site+"/?old#/monitor");
  await page.waitForURL(site+"/app/#/monitor");
  await page.getByTestId("monitor-page").waitFor();
  assert(watches>0,JSON.stringify(errors));
  assert.deepEqual(errors,[]);
  console.log("PASS",lang,width,height);
  await page.close();
}
} finally {await browser.close();}
