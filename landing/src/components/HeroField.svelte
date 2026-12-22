<script lang="ts">
  import { onMount } from "svelte";

  // Particles that converge into the forecast curve of the hero scene, then drift slowly.
  // They belong to the scene: their targets are sampled from the scene's own SVG paths.
  let canvas: HTMLCanvasElement | undefined = $state();

  onMount(() => {
    const cv = canvas;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const svg = document.querySelector<SVGSVGElement>(".scene-svg");
    const median = svg?.querySelector<SVGPathElement>(".median");
    const hist = svg?.querySelector<SVGPathElement>(".hist");
    if (!svg || !median || !hist) return;

    const VB_W = 820;
    const VB_H = 560;
    const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    type P = { sx: number; sy: number; tx: number; ty: number; r: number; a: number; ph: number; hue: number };
    let particles: P[] = [];
    let W = 0;
    let H = 0;
    let DPR = 1;
    let raf = 0;
    let start = 0;
    let inView = true;

    const rand = (() => {
      let s = 20261222;
      return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    })();

    function build(): void {
      const count = W < 520 ? 150 : 260;
      const histLen = hist!.getTotalLength();
      const medLen = median!.getTotalLength();
      particles = [];
      for (let i = 0; i < count; i++) {
        let tx: number;
        let ty: number;
        if (rand() < 0.28) {
          const pt = hist!.getPointAtLength(rand() * histLen);
          tx = pt.x + (rand() - 0.5) * 10;
          ty = pt.y + (rand() - 0.5) * 10;
        } else {
          const along = rand();
          const pt = median!.getPointAtLength(along * medLen);
          const spread = 6 + along * 66;
          tx = pt.x + (rand() - 0.5) * 14;
          ty = pt.y + (rand() + rand() - 1) * spread;
        }
        particles.push({
          sx: rand() * VB_W,
          sy: rand() * VB_H,
          tx,
          ty,
          r: 1.1 + rand() * 1.9,
          a: 0.35 + rand() * 0.55,
          ph: rand() * Math.PI * 2,
          hue: rand() < 0.18 ? 1 : 0,
        });
      }
    }

    function measure(): boolean {
      const r = cv!.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      W = r.width;
      H = r.height;
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      cv!.width = Math.round(W * DPR);
      cv!.height = Math.round(H * DPR);
      return true;
    }

    const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

    function paint(t: number): void {
      const k = W / VB_W;
      ctx!.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx!.clearRect(0, 0, W, H);
      const reduced = reduceMq.matches;
      const done = reduced ? 1 : ease((t - 0.3) / 2.4);
      const drift = reduced ? 0 : 1;
      for (const p of particles) {
        const x = p.sx + (p.tx - p.sx) * done + Math.sin(t * 0.5 + p.ph) * 2.2 * drift * done;
        const y = p.sy + (p.ty - p.sy) * done + Math.cos(t * 0.45 + p.ph) * 2.2 * drift * done;
        ctx!.globalAlpha = p.a * (0.55 + 0.45 * done);
        ctx!.fillStyle = p.hue ? "#ffb59f" : "#d9e0ff";
        ctx!.beginPath();
        ctx!.arc(x * k, y * k, p.r * Math.max(0.7, k), 0, Math.PI * 2);
        ctx!.fill();
      }
      ctx!.globalAlpha = 1;
    }

    function frame(now: number): void {
      raf = 0;
      if (!start) start = now;
      paint((now - start) / 1000);
      schedule();
    }

    function schedule(): void {
      if (raf || reduceMq.matches || !inView || document.hidden) return;
      raf = requestAnimationFrame(frame);
    }

    function refresh(): void {
      if (!measure()) return;
      build();
      start = 0;
      if (reduceMq.matches) paint(10);
      else schedule();
    }

    refresh();
    const ro = new ResizeObserver(() => refresh());
    ro.observe(cv);
    const io = new IntersectionObserver((entries) => {
      inView = entries.some((e) => e.isIntersecting);
      if (inView) schedule();
    });
    io.observe(cv);
    const onVis = () => schedule();
    document.addEventListener("visibilitychange", onVis);
    const onMq = () => refresh();
    reduceMq.addEventListener("change", onMq);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      reduceMq.removeEventListener("change", onMq);
    };
  });
</script>

<canvas bind:this={canvas}></canvas>
