import { isLang, pickLang, readStoredLang, storeLang } from "../lib/lang";
import type { Lang } from "../strings";

import { openingScenes } from "./content.ts";

const root = document.querySelector<HTMLElement>("#manual-root")!;
const phone = matchMedia("(max-width: 620px)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let teardown = new AbortController();

let pauseCurrent: (() => void) | undefined;
const duration = 4200;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const px = (value: number) => value + "px";
const translate = (x: number, y: number) => "translate(" + px(x) + ", " + px(y) + ")";

function enableStep(step: HTMLElement, signal: AbortSignal) {
  const visual = step.querySelector<HTMLElement>(".manual-visual")!;
  const scenes = [...visual.querySelectorAll<HTMLElement>(".manual-scene")];
  const notes = [...step.querySelectorAll<HTMLButtonElement>(".manual-points button")];
  const play = step.querySelector<HTMLButtonElement>('[data-action="play"]')!;
  const pointer = visual.querySelector<HTMLElement>(".manual-pointer")!;
  const progress = step.querySelector<HTMLElement>(".manual-time span")!;
  const count = step.querySelector<HTMLElement>(".manual-count")!;
  const intro = (openingScenes[step.id] ?? []).filter(name => scenes.some(scene => scene.dataset.scene === name));
  let active = 0;
  let index = 0;
  let focused = false;
  let timer: number | undefined;
  let frameTimers: number[] = [];
  let playing = false;
  let ended = false;
  let progressMotion: Animation | undefined;

  function position() {
    const scene = scenes[index];
    const image = scene.querySelector("img");
    const spotlight = scene.querySelector<HTMLElement>(".manual-spotlight")!;
    if (!image) return;
    const W = visual.clientWidth;
    const H = visual.clientHeight;
    const mobile = phone.matches && Boolean(scene.querySelector("source"));
    const source = mobile ? scene.querySelector("source")! : image;
    const ratio = Number(source.getAttribute("width")) / Number(source.getAttribute("height"));
    const width = Math.min(W, H * ratio);
    const height = width / ratio;
    const badges = [...scene.querySelectorAll<HTMLButtonElement>(".manual-hotspot")];
    const toPixels = (value: string) => {
      const [x, y, w, h] = value.split(",").map(Number);
      return { x: x * width / 100, y: y * height / 100, w: w * width / 100, h: h * height / 100 };
    };
    const boxOf = (badge: HTMLButtonElement) => toPixels(mobile ? badge.dataset.phoneBox! : badge.dataset.box!);
    const target = badges.find(badge => Number(badge.dataset.point) === active);
    const box = target ? boxOf(target) : undefined;
    const wideTable = ["prices", "awards"].includes(scene.dataset.scene!);
    const overview = ["search", "facts", "market"].includes(scene.dataset.scene!);
    const related = overview ? badges.map(boxOf) : [];
    if (scene.dataset.context && !phone.matches) related.push(toPixels(scene.dataset.context));
    const startX = Math.min(box?.x ?? 0, ...related.map(mark => mark.x));
    const endX = Math.max((box?.x ?? 0) + (box?.w ?? 0), ...related.map(mark => mark.x + mark.w));
    const span = endX - startX;
    // On phones the camera may zoom until the picture fills the width of the frame; wide tables zoom further to stay readable.
    const limit = mobile ? Math.max(1.65, W / width) : phone.matches ? 2.4 : overview ? 1.4 : 1.65;
    const zoom = !focused || !box || reduced.matches ? 1 :
      Math.max(1, Math.min(limit, (W - (mobile ? 24 : 48)) / span, (H - 48) / box.h));
    function offset(frame: number, image: number, point: number, length: number, keepCenter = false) {
      if (image * zoom <= frame) return (frame - image * zoom) / 2;
      const edge = frame - image * zoom;
      const min = Math.max(edge, 24 - point * zoom);
      const max = Math.min(0, frame - 24 - (point + length) * zoom);
      const center = keepCenter ? (frame - image * zoom) / 2 : frame / 2 - (point + length / 2) * zoom;
      return clamp(center, min <= max ? min : edge, min <= max ? max : 0);
    }
    let left = offset(W, width, startX, span);
    if (!mobile && zoom > 1) {
      // Start at the app's content edge when the target allows it, so row and field names stay whole.
      const edge = W - width * zoom;
      const content = -width * (wideTable ? 0.06 : 0.182) * zoom;
      const min = Math.max(edge, 24 - startX * zoom);
      const max = Math.min(0, W - 24 - endX * zoom);
      if (min <= max) left = clamp(content, min, max);
    }
    const top = offset(H, height, box?.y ?? 0, box?.h ?? 0, scene.dataset.scene === "market");
    const camera = scene.querySelector<HTMLElement>(".manual-camera")!;
    const centerX = (W - width) / 2;
    const centerY = (H - height) / 2;
    Object.assign(camera.style, {
      width: px(width), height: px(height), left: px(centerX), top: px(centerY),
      transform: zoom === 1 ? "" : translate(left - centerX, top - centerY) + " scale(" + zoom + ")",
    });
    const occupied = badges.map(boxOf).map(mark => ({
      left: left + mark.x * zoom, top: top + mark.y * zoom,
      right: left + (mark.x + mark.w) * zoom, bottom: top + (mark.y + mark.h) * zoom,
    }));
    const placed: typeof occupied = [];
    const ordered = target ? [target, ...badges.filter(badge => badge !== target)] : badges;
    ordered.forEach(badge => {
      const { left: x, top: y, right, bottom } = occupied[badges.indexOf(badge)];
      const selected = badge === target;
      badge.setAttribute("aria-pressed", String(selected));
      const size = selected ? 26 : 22;
      const xs = [x - size - 7, x, right - size, right + 7, 2, W - size - 2];
      const ys = [y, y - size - 7, bottom + 7, bottom - size, 2, H - size - 2];
      const candidates = [...xs.flatMap(bx => ys.map(by => [bx, by])), [x - size - 2, y - size - 2]];
      const distance = ([bx, by]: number[]) => Math.hypot(bx - (x - size - 7), by - y);
      candidates.sort((a, b) => distance(a) - distance(b));
      const targetInView = x >= -1 && y >= -1 && right <= W + 1 && bottom <= H + 1;
      const corner = (selected || (!focused && !phone.matches && targetInView)) ? candidates.find(([bx, by]) => bx >= 1 && by >= 1 && bx + size <= W - 1 && by + size <= H - 1 &&
        (focused ? [occupied[badges.indexOf(badge)]] : [...occupied, ...placed]).every(rect => bx + size <= rect.left || by + size <= rect.top || bx >= rect.right || by >= rect.bottom)) : undefined;
      badge.style.visibility = corner ? "" : "hidden";
      if (corner) {
        const [bx, by] = corner;
        badge.style.transform = translate((bx - left) / zoom, (by - top) / zoom) + " scale(" + 1 / zoom + ")";
        placed.push({ left: bx, top: by, right: bx + size, bottom: by + size });
      }
      if (!selected) return;
      const inset = 5 / zoom;
      const mark = boxOf(badge);
      spotlight.style.transform = translate(mark.x - inset, mark.y - inset);
      spotlight.style.width = px(mark.w + 2 * inset);
      spotlight.style.height = px(mark.h + 2 * inset);
      spotlight.style.borderWidth = px(2.5 / zoom);
      pointer.style.transform = translate((x + right) / 2, (y + bottom) / 2);
    });
    spotlight.hidden = !focused || !box || !box.w || !box.h;
    pointer.hidden = !playing || !box || reduced.matches;
  }

  function display(name: string) {
    index = Math.max(0, scenes.findIndex(scene => scene.dataset.scene === name));
    scenes.forEach((scene, i) => {
      scene.hidden = false;
      scene.inert = i !== index;
      scene.classList.toggle("is-current", i === index);
    });
    position();
  }

  function select(point: number, focus = true) {
    ended = false;
    active = (point + notes.length) % notes.length;
    focused = focus;
    notes.forEach((note, i) => note.setAttribute("aria-pressed", String(i === active)));
    count.textContent = (active + 1) + " / " + notes.length;
    display(!focus && intro.length ? intro[0] : notes[active].dataset.image!);
    if (playing && !reduced.matches) pointer.querySelector("span")?.animate(
      [{ transform: "scale(0.35)", opacity: 1 }, { transform: "scale(1.55)", opacity: 0 }],
      { delay: 480, duration: 260, easing: "ease-out" },
    );
  }

  function pause() {
    if (timer !== undefined) clearTimeout(timer);
    frameTimers.forEach(id => clearTimeout(id));
    frameTimers = [];
    timer = undefined;
    playing = false;
    progressMotion?.cancel();
    play.setAttribute("aria-label", play.dataset.play!);
    play.textContent = "▶";
    pointer.hidden = true;
    if (pauseCurrent === pause) pauseCurrent = undefined;
  }

  function advance() {
    progressMotion?.cancel();
    if (!reduced.matches) progressMotion = progress.animate(
      [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
      { duration, fill: "forwards" },
    );
    timer = window.setTimeout(() => {
      if (active === notes.length - 1) {
        ended = true;
        pause();
      }
      else {
        select(active + 1);
        advance();
      }
    }, duration);
  }

  step.addEventListener("click", event => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button");
    if (!button) return;
    if (button.dataset.point !== undefined) {
      pause();
      select(Number(button.dataset.point));
    } else if (button === play) {
      if (playing) {
        pause();
        return;
      }
      pauseCurrent?.();
      pauseCurrent = pause;
      playing = true;
      if (ended) select(0, false);
      play.setAttribute("aria-label", play.dataset.pause!);
      play.textContent = "Ⅱ";
      if (active === 0 && intro.length) {
        display(intro[0]);
        intro.slice(1).forEach((name, i) => frameTimers.push(window.setTimeout(() => display(name), 750 * (i + 1))));
        frameTimers.push(window.setTimeout(() => select(active), 750 * intro.length));
      } else select(active);
      advance();
    } else if (button.dataset.action) {
      pause();
      select(active + (button.dataset.action === "next" ? 1 : -1));
    }
  }, { signal });
  step.querySelector(".manual-stage")!.addEventListener("keydown", event => {
    const key = (event as KeyboardEvent).key;
    if (key !== "ArrowLeft" && key !== "ArrowRight") return;
    event.preventDefault();
    pause();
    select(active + (key === "ArrowRight" ? 1 : -1));
  }, { signal });
  const resize = new ResizeObserver(position);
  resize.observe(visual);
  const visibility = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) pause();
  });
  visibility.observe(visual);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); }, { signal });
  reduced.addEventListener("change", position, { signal });
  signal.addEventListener("abort", () => { resize.disconnect(); visibility.disconnect(); });
  select(0, false);
}

function show(lang: Lang, replace: boolean) {
  teardown.abort();
  pauseCurrent?.();
  teardown = new AbortController();
  const { signal } = teardown;
  if (replace) {
    const template = document.querySelector<HTMLTemplateElement>(`#manual-${lang}`)!;
    root.replaceChildren(template.content.cloneNode(true));
  }
  root.classList.add("manual-ready");
  document.documentElement.lang = lang;
  document.title = root.querySelector<HTMLElement>("[data-title]")!.dataset.title!;
  storeLang(window.localStorage, lang);

  const steps = [...root.querySelectorAll<HTMLElement>(".manual-step")];
  const links = [...root.querySelectorAll<HTMLAnchorElement>(".manual-rail a")];
  steps.forEach(step => enableStep(step, signal));
  function updateRail() {
    let current = 0;
    for (const [i, step] of steps.entries()) {
      if (step.getBoundingClientRect().top <= 175) current = i;
    }
    const status = root.querySelector<HTMLElement>(".manual-mobile-status")!;
    status.querySelector("span")!.textContent = (current + 1) + " / " + steps.length;
    status.querySelector("strong")!.textContent = links[current].querySelector(".rail-name")!.textContent;
    status.style.setProperty("--progress", (current + 1) * 100 / steps.length + "%");
    links.forEach((link, i) => {
      if (i === current) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
    });
  }
  window.addEventListener("scroll", updateRail, { passive: true, signal });
  window.addEventListener("resize", updateRail, { signal });
  updateRail();
  root.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach(button => {
    button.addEventListener("click", () => {
      const next = button.dataset.lang;
      if (!isLang(next) || next === lang) return;
      const url = new URL(location.href);
      url.searchParams.set("lang", next);
      history.replaceState(null, "", url);
      show(next, true);
      root.querySelector<HTMLButtonElement>(`[data-lang="${next}"]`)?.focus();
    }, { signal });
  });
}

const lang = pickLang(new URLSearchParams(location.search).get("lang"), readStoredLang(window.localStorage));
show(lang, lang === "en");
