import type { Page } from "@playwright/test";

export async function problems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const vw = window.innerWidth;
    if (document.documentElement.scrollWidth > vw + 0.5) out.push(`page scrolls sideways: ${document.documentElement.scrollWidth} > ${vw}`);
    const tableScrollers = new Set([...document.querySelectorAll(".twrap")]
      .filter((el) => ["auto", "scroll"].includes(getComputedStyle(el).overflowX)));
    const inScroller = (el: Element) => {
      if (el.closest(".rail, .tablewrap, .sr-only, .skip, .drawer:not(.open), .sidenav:not(.open), svg")) return true;
      const table = el.closest(".twrap");
      return table !== null && table !== el && tableScrollers.has(table);
    };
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

