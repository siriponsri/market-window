import { expect, test } from '@playwright/test';

const drug = '#/drug/FICTIONAL%20SAMPLE%201';
const routes = [
  ['Overview', drug], ['Research', drug + '/research'], ['Locator', drug + '/locator'],
  ['Market', drug + '/market'], ['Scout', '#/scout'], ['Competitor', drug + '/competitor'],
  ['Regulatory', drug + '/regulatory'], ['Studio', drug + '/studio'],
  ['Portfolio', '#/portfolio'], ['Start', '#/'], ['Replay', '#/replay'],
];
for (const width of [390, 1366]) for (const [name, route] of routes) {
  test(`Thai words stay together: ${name} at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/?lang=th' + route);
    await expect(page.locator('main')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const splits = await page.evaluate(() => {
      const segmenter = new Intl.Segmenter('th', { granularity: 'word' });
      const issues: string[] = [];
      const main = document.querySelector('#app')!;
      const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode as Text, el = node.parentElement;
        if (!el || el.closest('code, pre, .ids, .rp-id') || el.closest('a')?.textContent?.trim().startsWith('http')) continue;
        const style = getComputedStyle(el);
        if (style.visibility !== 'visible' || !el.getClientRects().length) continue;
        for (const word of segmenter.segment(node.data)) {
          if (!word.isWordLike || !/[\u0e00-\u0e7f]/u.test(word.segment)) continue;
          const lines = new Set<number>();
          for (let i = word.index; i < word.index + word.segment.length; i++) {
            const range = document.createRange();
            range.setStart(node, i); range.setEnd(node, i + 1);
            for (const rect of range.getClientRects()) if (rect.width && rect.height) lines.add(Math.round(rect.top));
          }
          if (lines.size > 1) issues.push(word.segment);
        }
        // Match compounds in normalized text, while retaining offsets into the DOM node.
        const offsets: number[] = [];
        let normalized = '';
        for (let i = 0; i < node.data.length; i++) {
          if (node.data[i] !== '\u2060') { offsets.push(i); normalized += node.data[i]; }
        }
        for (const compound of ['เผยแพร่', 'ข้อสรุป', 'ช่วงเปิดตลาด', 'ชุดหลักฐาน', 'เป้าหมาย', 'ที่ปรึกษากฎหมาย']) {
          let start = 0;
          while ((start = normalized.indexOf(compound, start)) !== -1) {
            const lines = new Set<number>();
            for (let i = start; i < start + compound.length; i++) {
              const range = document.createRange();
              range.setStart(node, offsets[i]); range.setEnd(node, offsets[i] + 1);
              for (const rect of range.getClientRects()) if (rect.width && rect.height) lines.add(Math.round(rect.top));
            }
            if (lines.size > 1) issues.push(compound);
            start += compound.length;
          }
        }
      }
      return issues;
    });
    expect(splits, `${name} at ${width}px: ${splits.join(', ')}`).toEqual([]);
  });
}
