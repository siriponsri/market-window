import { isLang, pickLang, readStoredLang, storeLang } from "../lib/lang";
import type { Lang } from "../strings";

const root = document.querySelector<HTMLElement>("#manual-root")!;
const phone = matchMedia("(max-width: 620px)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let teardown = new AbortController();
let timers = new Set<number>();

function enableStep(step: HTMLElement, signal: AbortSignal) {
  const scenes = [...step.querySelectorAll<HTMLElement>(".manual-scene")];
  const notes = [...step.querySelectorAll<HTMLButtonElement>(".manual-points button")];
  const hotspots = [...step.querySelectorAll<HTMLButtonElement>(".manual-hotspot")];
  const play = step.querySelector<HTMLButtonElement>('[data-action="play"]')!;
  let active = 0;
  let timer: number | undefined;
  let focused = false;

  const position = () => {
    for (const scene of scenes) scene.querySelector<HTMLElement>(".manual-camera")!.style.transform = "";
    for (const hotspot of hotspots) {
      const x = Number(phone.matches ? hotspot.dataset.phoneX : hotspot.dataset.x);
      const y = Number(phone.matches ? hotspot.dataset.phoneY : hotspot.dataset.y);
      hotspot.style.left = `${x}%`;
      hotspot.style.top = `${y}%`;
      const selected = Number(hotspot.dataset.point) === active;
      hotspot.setAttribute("aria-pressed", String(selected));
      if (selected && focused && !reduced.matches) {
        const zoom = phone.matches ? 1.12 : 1.3;
        hotspot.parentElement!.style.transform = `translate(${(50 - x) * (zoom - 1)}%, ${(50 - y) * (zoom - 1)}%) scale(${zoom})`;
      }
    }
  };

  const select = (index: number, focus = true) => {
    active = (index + notes.length) % notes.length;
    focused = focus;
    scenes.forEach(scene => { scene.hidden = scene.dataset.scene !== notes[active].dataset.image; });
    notes.forEach((note, i) => note.setAttribute("aria-pressed", String(i === active)));
    position();
  };

  const pause = () => {
    if (timer !== undefined) {
      clearInterval(timer);
      timers.delete(timer);
      timer = undefined;
    }
    play.textContent = play.dataset.play!;
  };

  step.addEventListener("click", event => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button");
    if (!button) return;
    if (button.dataset.point !== undefined) {
      pause();
      select(Number(button.dataset.point));
    } else if (button === play) {
      if (timer !== undefined) {
        pause();
        return;
      }
      select(active);
      play.textContent = play.dataset.pause!;
      timer = window.setInterval(() => {
        if (active === notes.length - 1) pause();
        else select(active + 1);
      }, 4200);
      timers.add(timer);
    } else if (button.dataset.action) {
      pause();
      select(active + (button.dataset.action === "next" ? 1 : -1));
    }
  }, { signal });
  phone.addEventListener("change", position, { signal });
  reduced.addEventListener("change", position, { signal });
  select(0, false);
}

function show(lang: Lang, replace: boolean) {
  teardown.abort();
  timers.forEach(timer => clearInterval(timer));
  timers = new Set();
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
