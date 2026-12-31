import { initLang } from "../lib/i18n.svelte";
import { mountIslands } from "../lib/islands";
import { initFinder, initHeroIntro, initReveal, initTour } from "../lib/interactions";
import { APP_ROUTE } from "../lib/routes";

// The app used to live at the site root. Links shared then still open the same page.
if (location.hash.startsWith("#/")) location.replace(APP_ROUTE + location.hash);

// Apply the saved language to the static HTML before the islands mount.
document.documentElement.classList.add("js");
initLang();
mountIslands();
initHeroIntro();
initFinder();
initTour();
initReveal();
