// QA helper: screenshots of the public landing in Thai and English at 1366 and 390, plus the peak
// section at three scroll positions. Run after `npm run build`: `npm run shots`. Output goes to lab/ (gitignored).
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { preview } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const out = `${root}lab`;
mkdirSync(out, { recursive: true });

const server = await preview({ root, preview: { host: "127.0.0.1", port: 4182, strictPort: true } });
const base = "http://127.0.0.1:4182";
const browser = await chromium.launch(
  process.env.MW_CHROMIUM_EXECUTABLE ? { executablePath: process.env.MW_CHROMIUM_EXECUTABLE } : {},
);

async function settle(page) {
  await page.waitForLoadState("load");
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  });
  await page.waitForTimeout(450);
}

try {
  for (const lang of ["th", "en"]) {
    for (const width of [1366, 390]) {
      const height = width === 390 ? 844 : 900;
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, locale: "en-US" });
      const page = await context.newPage();
      const suffix = `${lang}-${width}`;

      // Landing: scroll through first so count-ups finish, then capture sections and full page.
      await page.goto(`${base}/?lang=${lang}`);
      await settle(page);
      await page.screenshot({ path: `${out}/landing-${suffix}.png` });

      const sections = ["#risk", "#window", "#sources", "#proof", "#close"];
      for (const sel of sections) {
        await page.evaluate((s) => {
          const el = document.querySelector(s);
          if (el) window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top, behavior: "instant" });
        }, sel);
        await page.waitForTimeout(1150);
        await page.screenshot({ path: `${out}/landing-${suffix}-${sel.replace("#", "")}.png` });
      }
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${out}/landing-${suffix}-full.png`, fullPage: true });

      // Peak at three scroll positions (0.03, 0.5, 0.97 through the scroll room).
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await page.waitForTimeout(200);
      const peaks = [0.03, 0.5, 0.965];
      for (let i = 0; i < peaks.length; i++) {
        await page.evaluate((p) => {
          const el = document.querySelector("#window");
          if (!el) return;
          const top = window.scrollY + el.getBoundingClientRect().top;
          const room = el.offsetHeight - window.innerHeight;
          window.scrollTo({ top: top + room * p, behavior: "instant" });
        }, peaks[i]);
        await page.waitForTimeout(i === peaks.length - 1 ? 1500 : 1300);
        await page.screenshot({ path: `${out}/peak-${width}-${lang}-p${i + 1}.png` });
      }

      await context.close();
    }
  }

  // Reduced-motion landing proof + peak for the record.
  const rm = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: "reduce", deviceScaleFactor: 1 });
  const rmPage = await rm.newPage();
  await rmPage.goto(`${base}/?lang=th#window`);
  await settle(rmPage);
  await rmPage.screenshot({ path: `${out}/peak-1366-reduced.png` });
  await rm.close();
} finally {
  await browser.close();
  await server.close();
}

console.log(`Screenshots written to ${out}`);
