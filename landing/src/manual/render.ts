import { readFileSync } from "node:fs";
import { protectThai } from "../lib/lang.ts";
import type { Lang } from "../strings.ts";
import { openingScenes, railLabels, steps, tools, ui, type Copy } from "./content.ts";

type Box = { x: number; y: number; width: number; height: number };
type Shot = { file: string; width: number; height: number; marks: Box[] };

const escape = (value: string) => value.replace(/[&<>"']/g, char =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);

function validMark(mark: Shot["marks"][number] | undefined): mark is Shot["marks"][number] {
  return Boolean(mark && mark.width > 0 && mark.height > 0 && mark.x >= 0 && mark.x + mark.width <= 100 && mark.y >= 0 && mark.y + mark.height <= 100);
}

function picture(desktop: Shot, phone: Shot | undefined, alt: string, eager = false) {
  return `<picture>${phone ? `<source media="(max-width: 620px)" srcset="/shots/manual/${phone.file}" width="${phone.width}" height="${phone.height}">` : ""}<img src="/shots/manual/${desktop.file}" width="${desktop.width}" height="${desktop.height}" loading="${eager ? "eager" : "lazy"}" alt="${alt}"></picture>`;
}

function guide(lang: Lang, shots: Record<string, Shot>) {
  const copy = (text: Copy) => escape(lang === "th" ? protectThai(text[0]) : text[1]);
  const title = copy(ui.title);
  const heading = lang === "en" ? title.replace("Market Window ", "Market&nbsp;Window<br> ") : title;
  const ids = steps.map((_, i) => `step-${i + 1}`);
  const rail = railLabels.map((label, i) => `<li><a href="#${ids[i]}"${i === 0 ? ' aria-current="step"' : ""}><span>${i + 1}</span> <span class="rail-name">${copy(label)}</span></a></li>`).join("");

  const hero = shots[`facts-${lang}`];
  const sections = steps.map((step, i) => {
    const scenes = [...new Set([...step.points.map(([name]) => name), ...(openingScenes[ids[i]] ?? [])])].map(name => {
      const group = step.points.map(([, text], point) => ({ text, point })).filter(({ point }) => step.points[point][0] === name);
      const desktop = shots[`${name}-${lang}`];
      const phone = shots[`${name}-${lang}-phone`];
      // These app tables scroll horizontally on phones. The desktop view keeps
      // the price, buyer and winner in the same frame as the selected row.
      const wideTable = name === "prices" || name === "awards";
      const usePhone = !wideTable && phone && phone.marks.length >= group.length && phone.marks.every(validMark);
      if (!desktop && !group.length) return "";
      const image = desktop
        ? picture(desktop, usePhone ? phone : undefined, copy(step.title))
        : `<p class="manual-missing">${copy(ui.unavailable)}</p>`;
      const context = wideTable ? desktop?.marks[desktop.marks.length - 1] : undefined;
      const markers = group.map(({ text, point }, index) => {
        const markIndex = name === "monitor" ? index + 1 : index;
        const mark = desktop?.marks[markIndex];
        if (!validMark(mark)) return "";
        const mobile = usePhone ? phone.marks[markIndex] ?? mark : mark;
        return `<button type="button" class="manual-hotspot" data-point="${point}" data-box="${[mark.x, mark.y, mark.width, mark.height].join(",")}" data-phone-box="${[mobile.x, mobile.y, mobile.width, mobile.height].join(",")}" aria-label="${point + 1}. ${copy(text)}">${point + 1}</button>`;
      }).join("");
      const captions = group.map(({ text, point }) => `<p>${point + 1}. ${copy(text)}</p>`).join("");
      return `<figure class="manual-scene" data-scene="${name}"${validMark(context) ? ' data-context="' + [context.x, context.y, context.width, context.height].join(",") + '"' : ""}${group.length ? "" : " hidden"}><div class="manual-frame"><div class="manual-camera">${image}<div class="manual-spotlight" hidden></div>${markers}</div></div><figcaption>${captions}</figcaption></figure>`;
    }).join("");
    const points = step.points.map(([name, text], point) =>
      `<li><button type="button" data-point="${point}" data-image="${name}" aria-pressed="${point === 0}"><span aria-hidden="true">${point + 1}</span><span>${copy(text)}</span></button></li>`).join("");
    return `<section class="manual-step" id="${ids[i]}" aria-labelledby="${ids[i]}-title">
      <h2 id="${ids[i]}-title">${copy(step.title)}</h2><p class="manual-brief">${copy(step.brief)}</p>
      <div class="manual-stage" tabindex="-1">
        <div class="manual-player">
          <div class="manual-visual">${scenes}<div class="manual-pointer" aria-hidden="true" hidden><span></span></div></div>
          <div class="manual-controls">
            <button type="button" data-action="prev" aria-label="${copy(ui.prev)}">‹</button>
            <button type="button" data-action="play" aria-label="${copy(ui.play)}" data-play="${copy(ui.play)}" data-pause="${copy(ui.pause)}">▶</button>
            <button type="button" data-action="next" aria-label="${copy(ui.next)}">›</button>
            <span class="manual-count">1 / ${step.points.length}</span>
            <div class="manual-time" aria-hidden="true"><span></span></div>
          </div>
        </div>
        <div class="manual-notes">
          <ol class="manual-points">${points}</ol>
          <a class="text-link manual-try" href="${step.href}">${copy(ui.try)}</a>
        </div>
      </div>
    </section>`;
  }).join("");

  return `<div data-guide data-title="${title}">
    <a class="skip-link" href="#manual-main">${copy(ui.skip)}</a>
    <header class="site-header"><div class="header-inner">
      <a class="brand" href="/"><img src="/favicon.svg" width="28" height="28" alt="">Market Window</a>
      <a class="manual-app text-link" href="/app/">${copy(ui.app)}</a>
      <div class="lang-toggle" role="group" aria-label="Language">
        <button type="button" lang="th" data-lang="th" aria-pressed="${lang === "th"}">ไทย</button>
        <button type="button" lang="en" data-lang="en" aria-pressed="${lang === "en"}">EN</button>
      </div>
    </div></header>
    <main class="container manual-main" id="manual-main">
      <div class="manual-intro"><div><h1>${heading}</h1><p>${copy(ui.intro)}</p><a class="btn btn-coral" href="#step-1">${lang === "th" ? "เริ่มอ่านคู่มือ" : "Start the guide"}</a></div>
        ${hero ? `<div class="manual-hero-shot">${picture(hero, undefined, copy(steps[1].title), true)}</div>` : ""}
      </div>
      <div class="manual-layout">
        <nav class="manual-rail" aria-label="${copy(ui.steps)}"><div class="manual-mobile-status" aria-hidden="true"><span></span><strong></strong><i></i></div><ol>${rail}</ol></nav>
        <div class="manual-body">${sections}
          <section class="manual-other" aria-labelledby="manual-other-title"><h2 id="manual-other-title">${copy(ui.tools)}</h2>
            <dl>${tools.map(([name, body]) => `<div><dt lang="en">${escape(name)}</dt><dd>${copy(body)}</dd></div>`).join("")}</dl>
          </section>
          <div class="manual-close"><p>${lang === "th" ? "ลองค้นหายาที่คุณสนใจ" : "Look up a drug you want to explore."}</p><a class="btn btn-coral" href="/app/">${copy(ui.app)}</a></div>
        </div>
      </div>
    </main>
    <footer class="site-footer"><div class="container footer-inner">
      <a class="brand" href="/">Market Window</a>
      <nav class="footer-links" aria-label="${lang === "th" ? "ลิงก์ส่วนท้าย" : "Footer links"}"><a href="/">${copy(ui.home)}</a><a href="/app/">${copy(ui.app)}</a></nav>
    </div></footer>
  </div>`;
}

export function manualHtml() {
  const shots: Record<string, Shot> = JSON.parse(readFileSync(new URL("../../public/shots/manual/shots.json", import.meta.url), "utf8"));
  return `<div id="manual-root">${guide("en", shots)}</div><template id="manual-th">${guide("th", shots)}</template><template id="manual-en">${guide("en", shots)}</template>`;
}
