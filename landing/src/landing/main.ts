import "../styles/global.css";
import { initLang } from "../lib/i18n.svelte";
import { mountIslands } from "../lib/islands";
import { initFinder, initParallax, initReveal, initTour } from "../lib/interactions";

// Apply the saved language to the static HTML before the islands mount.
document.documentElement.classList.add("js");
initLang();
mountIslands();
initFinder();
initTour();
initReveal();
initParallax();
