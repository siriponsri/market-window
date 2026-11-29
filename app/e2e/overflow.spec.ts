import { expect, test, type Page } from "@playwright/test";

// Bounding-box overflow check with the bundled fonts, English and Thai, at 1440, 1280 and 390 px.
const FULL = process.env.MW_E2E_FULL === "1";
const DRUG = encodeURIComponent(FULL ? "AIR POLYMER TYPE A" : "FICTIONAL SAMPLE 1");
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
];
const PAGES = [
  { name: "start", hash: "#/" },
  { name: "dossier", hash: `#/drug/${DRUG}` },
  { name: "gap", hash: `#/drug/${DRUG}?target=2099-03-01` },
  { name: "inside", hash: `#/drug/${DRUG}?target=2015-06-01` },
  { name: "before origin", hash: `#/drug/${DRUG}?target=2000-01-01` },
  { name: "not built", hash: `#/drug/${DRUG}/fto` },
];

async function problems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const vw = window.innerWidth;
    if (document.documentElement.scrollWidth > vw + 0.5) out.push(`page scrolls sideways: ${document.documentElement.scrollWidth} > ${vw}`);
    const inScroller = (el: Element) => !!el.closest(".rail, .tablewrap, .sr-only, .skip, .drawer:not(.open), svg");
    const describe = (el: Element) => `${el.tagName.toLowerCase()}.${(el as HTMLElement).className || ""} "${(el.textContent || "").trim().slice(0, 40)}"`;
    const display = (el: Element) => getComputedStyle(el).display;

    // 1. No element outside the viewport.
    for (const el of document.body.querySelectorAll("*")) {
      if (inScroller(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.left < -0.5 || r.right > vw + 0.5) out.push(`outside viewport: ${describe(el)} [${r.left.toFixed(1)}, ${r.right.toFixed(1)}]`);
    }
    // 2. Text never leaves its block box (horizontal) and no block clips its own text.
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent?.trim()) continue;
      let host = node.parentElement!;
      if (inScroller(host)) continue;
      while (host !== document.body && display(host) === "inline") host = host.parentElement!;
      const range = document.createRange();
      range.selectNodeContents(node);
      const tr = range.getBoundingClientRect();
      const hr = host.getBoundingClientRect();
      if (tr.width > 0 && (tr.left < hr.left - 1 || tr.right > hr.right + 1)) out.push(`text outside its box: ${describe(host)}`);
      if (host.scrollWidth > host.clientWidth + 1 && getComputedStyle(host).overflowX === "visible" && display(host) !== "table-cell")
        out.push(`text wider than box: ${describe(host)} ${host.scrollWidth} > ${host.clientWidth}`);
      // Thai needs tall leading so tone marks and stacked vowels are not clipped.
      if (document.documentElement.lang === "th" && /[฀-๿]/.test(node.textContent!)) {
        const cs = getComputedStyle(node.parentElement!);
        const ratio = parseFloat(cs.lineHeight) / parseFloat(cs.fontSize);
        if (!(ratio >= 1.4 - 0.001)) out.push(`Thai leading ${ratio.toFixed(2)} < 1.4: ${describe(host)}`);
      }
    }
    // 3. Timeline labels never touch each other.
    const labels = [...document.querySelectorAll<HTMLElement>(".tl")].map((el) => ({ el, r: el.getBoundingClientRect() }));
    for (let i = 0; i < labels.length; i++)
      for (let j = i + 1; j < labels.length; j++) {
        const a = labels[i].r;
        const b = labels[j].r;
        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(`timeline labels overlap: ${describe(labels[i].el)} and ${describe(labels[j].el)}`);
      }
    // 4. Timeline labels stay inside their track.
    const track = document.querySelector(".track");
    if (track) {
      const tr = track.getBoundingClientRect();
      for (const { el, r } of labels) if (r.left < tr.left - 1 || r.right > tr.right + 1 || r.bottom > tr.bottom + 1) out.push(`timeline label outside track: ${describe(el)}`);
    }
    return out;
  });
}

for (const size of SIZES) {
  for (const lang of ["en", "th"]) {
    for (const theme of ["light", "dark"]) {
      test(`no overflow at ${size.width}px, ${lang}, ${theme}`, async ({ page }) => {
        await page.setViewportSize(size);
        const failures: string[] = [];
        for (const entry of PAGES) {
          await page.goto(`/?lang=${lang}&theme=${theme}${entry.hash}`);
          await page.locator("main h1, main h2").first().waitFor();
          await page.evaluate(async () => {
            await document.fonts.ready;
            await Promise.all([document.fonts.load('16px "Source Sans 3"', "Aa"), document.fonts.load('16px "Noto Sans Thai"', "ก")]);
          });
          const fonts = await page.evaluate(() => ({
            latin: document.fonts.check('16px "Source Sans 3"', "Aa"),
            thai: document.fonts.check('16px "Noto Sans Thai"', "ก"),
          }));
          expect(fonts, "bundled fonts must be loaded").toEqual({ latin: true, thai: true });
          for (const p of await problems(page)) failures.push(`${entry.name}: ${p}`);
        }
        expect(failures, failures.join("\n")).toEqual([]);
      });
    }
  }
}
