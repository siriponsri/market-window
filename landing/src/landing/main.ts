import "../styles/global.css";
import { initLang } from "../lib/i18n.svelte";
import { mountIslands } from "../lib/islands";

// Apply the saved language to the static HTML before the islands mount.
initLang();
mountIslands();
