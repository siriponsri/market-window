import { mount } from "svelte";
import CountUp from "../components/CountUp.svelte";
import ForecastFan from "../components/ForecastFan.svelte";
import LangToggle from "../components/LangToggle.svelte";
import ParticleField from "../components/ParticleField.svelte";

/** Upgrades the static Thai HTML in place with the interactive Svelte islands. */
export function mountIslands(): void {
  document.querySelectorAll<HTMLElement>('[data-island="lang-toggle"]').forEach((el) => {
    el.replaceChildren();
    mount(LangToggle, { target: el });
  });

  document.querySelectorAll<HTMLElement>('[data-island="hero-field"]').forEach((el) => {
    el.replaceChildren();
    mount(ParticleField, { target: el });
  });

  document.querySelectorAll<HTMLElement>('[data-island="peak-fan"]').forEach((el) => {
    el.replaceChildren();
    mount(ForecastFan, { target: el });
  });

  document.querySelectorAll<HTMLElement>('[data-island="count"]').forEach((el) => {
    const value = Number(el.dataset.value);
    if (!Number.isFinite(value)) return;
    const decimals = Number(el.dataset.decimals ?? "0");
    el.replaceChildren();
    mount(CountUp, {
      target: el,
      props: { value, decimals: Number.isFinite(decimals) ? decimals : 0 },
    });
  });
}
