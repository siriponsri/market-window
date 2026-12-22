/** Drug search in the hero: sends the typed name to the live drug page of the app. */
export function liveUrl(name: string): string {
  return `/app/#/live/${encodeURIComponent(name.trim())}`;
}

export function initFinder(): void {
  const form = document.getElementById("finder");
  const input = document.getElementById("drug-q") as HTMLInputElement | null;
  if (!form || !input) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) {
      input.focus();
      return;
    }
    window.location.assign(liveUrl(name));
  });

  form.querySelectorAll<HTMLButtonElement>("button[data-drug]").forEach((button) => {
    button.addEventListener("click", () => {
      window.location.assign(liveUrl(button.dataset.drug ?? ""));
    });
  });
}

/** Product tour: maps scroll progress through the pinned section onto step 1, 2 or 3. */
export function initTour(): void {
  const tour = document.getElementById("product");
  if (!tour) return;
  const pinned = () =>
    window.matchMedia("(min-width: 981px) and (min-height: 620px)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let raf = 0;
  const update = () => {
    raf = 0;
    if (!pinned()) return;
    const rect = tour.getBoundingClientRect();
    const span = Math.max(1, rect.height - window.innerHeight);
    const progress = Math.min(1, Math.max(0, -rect.top / span));
    const step = progress < 0.34 ? 1 : progress < 0.67 ? 2 : 3;
    if (tour.dataset.step !== String(step)) tour.dataset.step = String(step);
  };
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  update();
}

const REVEAL = [
  ".section-head > *", ".tour-head > *", ".question", ".ledger-row", ".proof-findings > *", ".proof-caveat",
  ".follow-copy > *", ".flow-steps li", ".flow figcaption", ".close .container > *", ".site-footer .container",
];

/** Scroll reveal: groups fade and rise in turn as they enter the viewport. Skipped for reduced motion. */
export function initReveal(): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  const seen = new Set<Element>();
  const targets: HTMLElement[] = [];
  for (const selector of REVEAL) {
    const group = Array.from(document.querySelectorAll<HTMLElement>(selector));
    group.forEach((el, index) => {
      if (seen.has(el)) return;
      seen.add(el);
      el.classList.add("reveal");
      el.style.setProperty("--d", `${Math.min(index, 6) * 90}ms`);
      targets.push(el);
    });
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("in");
        io.unobserve(entry.target);
      }
    },
    { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
  );
  targets.forEach((el) => io.observe(el));
}

/** Slow parallax on the hero scene while the hero is on screen. */
export function initParallax(): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const hero = document.getElementById("hero");
  if (!hero) return;
  let raf = 0;
  const update = () => {
    raf = 0;
    const y = Math.min(window.scrollY, 900);
    hero.style.setProperty("--sy", String(y));
  };
  window.addEventListener(
    "scroll",
    () => {
      if (!raf) raf = requestAnimationFrame(update);
    },
    { passive: true },
  );
}
