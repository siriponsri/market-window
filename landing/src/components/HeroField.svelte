<script lang="ts">
  import { onMount } from "svelte";

  // Particles that converge into the forecast curve of the hero scene, then settle.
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
    let settled = false;
    const duration = 1.3;
    const root = document.documentElement;
    const trace = svg.querySelector<SVGPathElement>(".scene-trace");
    const traceLength = trace?.getTotalLength() ?? 0;
    const tracePoints = Array.from({ length: 97 }, (_, i) =>
      trace?.getPointAtLength(i / 96 * traceLength));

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
          r: 1.15 + rand() * 1.45,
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
      const k = Math.min(W / VB_W, H / VB_H);
      ctx!.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx!.clearRect(0, 0, W, H);
      ctx!.translate((W - VB_W * k) / 2, (H - VB_H * k) / 2);
      ctx!.scale(k, k);
      const reduced = reduceMq.matches;
      const done = reduced ? 1 : ease(t / 1.05);
      for (const p of particles) {
        const arc = Math.sin(Math.PI * done);
        const x = p.sx + (p.tx - p.sx) * done + Math.cos(p.ph) * 56 * arc;
        const y = p.sy + (p.ty - p.sy) * done + Math.sin(p.ph) * 94 * arc;
        ctx!.globalAlpha = p.a * (0.22 + 0.78 * done);
        ctx!.fillStyle = p.hue ? "#c9b8ff" : "#a7e9dc";
        ctx!.beginPath();
        ctx!.arc(x, y, p.r * (1 + 0.25 * arc), 0, Math.PI * 2);
        ctx!.fill();
      }
      if (!reduced) {
        for (const [delay, tint, radius] of [[.23, "#8cf3de", 38], [.37, "#bba8ff", 25]] as const) {
          const progress = (t - delay) / .88;
          if (progress <= 0 || progress >= 1) continue;
          const point = tracePoints[Math.round(ease(progress) * 96)];
          if (!point) continue;
          const { x, y } = point;
          const light = ctx!.createRadialGradient(x, y, 0, x, y, radius);
          light.addColorStop(0, "#f1fff9");
          light.addColorStop(.16, tint);
          light.addColorStop(1, "transparent");
          ctx!.globalAlpha = .78 * Math.sin(Math.PI * progress);
          ctx!.fillStyle = light;
          ctx!.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        }
      }
      ctx!.globalAlpha = 1;
    }

    function frame(now: number): void {
      raf = 0;
      if (!start) start = now;
      const elapsed = (now - start) / 1000;
      settled = elapsed >= duration;
      paint(Math.min(elapsed, duration));
      schedule();
    }

    function schedule(): void {
      if (raf || settled || reduceMq.matches || !inView || document.hidden ||
          !root.classList.contains("hero-intro")) return;
      raf = requestAnimationFrame(frame);
    }

    function refresh(): void {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (!measure()) return;
      build();
      if (reduceMq.matches || settled) paint(duration);
      schedule();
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
    const intro = new MutationObserver(() => {
      if (!root.classList.contains("hero-intro")) return;
      intro.disconnect();
      schedule();
    });
    if (!root.classList.contains("hero-intro")) {
      intro.observe(root, { attributes: true, attributeFilter: ["class"] });
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      intro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      reduceMq.removeEventListener("change", onMq);
    };
  });
</script>

<canvas bind:this={canvas}></canvas>
