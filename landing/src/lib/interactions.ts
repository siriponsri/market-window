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
}

/** Product tour: maps scroll progress through the pinned section onto step 1, 2 or 3. */
export function initTour(): void {
  const tour = document.getElementById("product");
  if (!tour) return;
  const pinned = () =>
    window.matchMedia("(min-width: 981px) and (min-height: 720px)").matches &&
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

/** Start after the deferred tour script has had a chance to open its dialog. */
export function initHeroIntro(): void {
  const root = document.documentElement;
  const start = () => {
    if (root.hasAttribute("data-mw-tour-active")) return;
    root.classList.add("hero-intro");
    observer.disconnect();
  };
  const observer = new MutationObserver(start);
  const ready = () => {
    observer.observe(root, { attributes: true, attributeFilter: ["data-mw-tour-active"] });
    start();
  };
  if (document.readyState === "complete") ready();
  else window.addEventListener("load", ready, { once: true });
}

/** Editorial content enters once, while native scrolling keeps full control. */
export function initReveal(): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("section-entered");
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".tour-head, .tour-stage, .sources .section-head, .question, .proof .section-head, .ledger-row, .proof-notes, .follow-copy, .close .container")
    .forEach((section) => observer.observe(section));
}
