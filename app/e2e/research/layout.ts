import type { Page } from "@playwright/test";

export async function tableClipping(page: Page) {
  return page.getByTestId("rp-audit").evaluate((table) => {
    const wrap = table.parentElement!.getBoundingClientRect();
    const failures: string[] = [];
    for (const row of table.querySelectorAll("tbody tr")) {
      const id = row.querySelector(".rp-id")?.textContent ?? "(missing ID)";
      const rowBox = row.getBoundingClientRect();
      if (!rowBox.height || rowBox.left < wrap.left - 1 || rowBox.right > wrap.right + 1) {
        failures.push(id + ": row outside audit wrapper");
      }
      for (const [index, cell] of [...row.querySelectorAll("td")].entries()) {
        const box = cell.getBoundingClientRect();
        const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!node.textContent?.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          if ([...range.getClientRects()].some((rect) => rect.width > 0 && (
            rect.left < box.left - 1 || rect.right > box.right + 1 ||
            rect.top < rowBox.top - 1 || rect.bottom > rowBox.bottom + 1
          ))) failures.push(`${id}, column ${index + 1}: "${node.textContent.trim()}" outside row/cell`);
        }
      }
    }
    return failures;
  });
}

/** Lines of one or two words left alone at the end of a wrapped heading or label (owner layout rule). */
export async function shortHeadingLines(page: Page, selector = "main h1, main h2, main h3") {
  return page.locator(selector).evaluateAll((headings, checkedSelector) => {
    const words = new Intl.Segmenter(document.documentElement.lang, { granularity: "word" });
    const graphemes = new Intl.Segmenter(document.documentElement.lang, { granularity: "grapheme" });
    const failures: string[] = [];
    let visible = false;
    for (const heading of headings) {
      if (!heading.getBoundingClientRect().height) continue;
      visible = true;
      const lines: { top: number; bottom: number; text: string }[] = [];
      const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const { index, segment } of graphemes.segment(node.textContent ?? "")) {
          const range = document.createRange();
          range.setStart(node, index);
          range.setEnd(node, index + segment.length);
          const rect = range.getBoundingClientRect();
          if (!rect.width) continue;
          let line = lines.find((existing) => rect.top < existing.bottom && rect.bottom > existing.top);
          if (!line) {
            line = { top: rect.top, bottom: rect.bottom, text: "" };
            lines.push(line);
          } else {
            line.top = Math.max(line.top, rect.top);
            line.bottom = Math.min(line.bottom, rect.bottom);
          }
          line.text += segment;
        }
      }
      if (lines.length < 2) continue;
      const short = lines.filter(({ text }) => [...words.segment(text)].filter((word) => word.isWordLike).length <= 2);
      if (short.length) failures.push(`${heading.textContent?.trim()} => ${lines.map(({ text }) => text.trim()).join(" | ")}`);
    }
    return visible ? failures : ["No visible headings or labels for " + checkedSelector];
  }, selector);
}

