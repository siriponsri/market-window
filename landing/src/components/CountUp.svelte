<script lang="ts">
  import { onMount } from "svelte";

  let { value, decimals = 0, duration = 950 }: { value: number; decimals?: number; duration?: number } = $props();

  function format(n: number, digits: number): string {
    return digits > 0 ? n.toFixed(digits) : String(Math.round(n));
  }

  const finalText = $derived(format(value, decimals));
  // Set to the measured value in onMount before first paint; never animated under reduced motion.
  let shown = $state(0);
  let host: HTMLSpanElement | undefined = $state();
  let raf = 0;

  onMount(() => {
    shown = value;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || value <= 0) return;

    let started = false;
    const run = () => {
      if (started) return;
      started = true;
      const t0 = performance.now();
      shown = 0;
      const tick = (now: number) => {
        raf = 0;
        const k = Math.min(1, (now - t0) / duration);
        shown = value * (1 - Math.pow(1 - k, 3));
        if (k < 1) raf = requestAnimationFrame(tick);
        else shown = value;
      };
      raf = requestAnimationFrame(tick);
    };

    if (typeof IntersectionObserver === "undefined" || !host) {
      run();
    } else {
      const io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              io.disconnect();
              run();
            }
          }
        },
        { threshold: 0.35 },
      );
      io.observe(host);
      return () => {
        io.disconnect();
        if (raf) cancelAnimationFrame(raf);
      };
    }
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  });
</script>

<span class="count" bind:this={host} aria-hidden="true">{format(shown, decimals)}</span><span class="sr-only">{finalText}</span>
