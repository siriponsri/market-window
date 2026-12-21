<script lang="ts">
  import { onMount } from "svelte";

  let canvas: HTMLCanvasElement | undefined = $state();

  onMount(() => {
    if (!canvas) return;
    const ctxOrNull = canvas.getContext("2d");
    if (!ctxOrNull) return;
    const sectionOrNull = canvas.closest<HTMLElement>(".peak");
    if (!sectionOrNull) return;
    const cv: HTMLCanvasElement = canvas;
    const ctx: CanvasRenderingContext2D = ctxOrNull;
    const section: HTMLElement = sectionOrNull;

    type FanParticle = {
      sx: number;
      sy: number;
      u: number;
      kind: 0 | 1 | 2;
      r: number;
      a: number;
      c: number;
      ph: number;
      tw: number;
      delay: number;
    };

    const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = mqReduce.matches;
    let W = 0;
    let H = 0;
    let DPR = 1;
    let particles: FanParticle[] = [];
    let raf = 0;
    let running = false;
    let inView = false;
    let last = 0;
    let time = 0;
    let target = 0;
    let displayed = 0;
    let scrollable = 1;
    let resizeTimer = 0;
    let stateAttr = "";

    const palette: Array<[number, number, number, number]> = [
      [226, 240, 255, 0.62],
      [159, 240, 226, 0.26],
      [199, 181, 255, 0.16],
    ];

    function makeSprite(r: number, g: number, b: number, a: number): HTMLCanvasElement {
      const c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
      const x = c.getContext("2d");
      if (x) {
        const grad = x.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, `rgba(255,255,255,${Math.min(1, a * 1.35)})`);
        grad.addColorStop(0.16, `rgba(${r},${g},${b},${a})`);
        grad.addColorStop(0.42, `rgba(${r},${g},${b},${a * 0.34})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        x.fillStyle = grad;
        x.fillRect(0, 0, 64, 64);
      }
      return c;
    }
    const sprites = palette.map(([r, g, b, a]) => makeSprite(r, g, b, a));

    function clamp(v: number, lo: number, hi: number): number {
      return v < lo ? lo : v > hi ? hi : v;
    }
    function smoothstep(v: number, a: number, b: number): number {
      const t = clamp((v - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    }
    function easeInOut(k: number): number {
      return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    }

    function seed(): void {
      const n = W < 720 ? 150 : 280;
      particles = new Array<FanParticle>(n);
      for (let i = 0; i < n; i++) {
        const kr = Math.random();
        const kind: 0 | 1 | 2 = kr < 0.42 ? 0 : kr < 0.84 ? 1 : 2;
        const cr = Math.random();
        particles[i] = {
          sx: 0.04 + Math.random() * 0.92,
          sy: 0.12 + Math.random() * 0.78,
          u: Math.random(),
          kind,
          r: 0.75 + Math.random() * Math.random() * 1.7,
          a: 0.45 + Math.random() * 0.5,
          c: cr < 0.46 ? 1 : cr < 0.86 ? 2 : 0,
          ph: Math.random() * Math.PI * 2,
          tw: 0.4 + Math.random() * 0.9,
          delay: Math.random(),
        };
      }
    }

    function measure(): boolean {
      const r = cv.getBoundingClientRect();
      if (r.width < 20 || r.height < 20) return false;
      W = r.width;
      H = r.height;
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * DPR);
      cv.height = Math.round(H * DPR);
      scrollable = Math.max(1, section.offsetHeight - window.innerHeight);
      return true;
    }

    function readTarget(): number {
      if (reduced) return 1;
      const rect = section.getBoundingClientRect();
      return clamp(-rect.top / scrollable, 0, 1);
    }

    function setPeakState(p: number): void {
      const next = reduced || p >= 0.82 ? "assembled" : p < 0.04 ? "scattered" : "moving";
      if (next !== stateAttr) {
        stateAttr = next;
        section.dataset.peak = next;
      }
    }

    function draw(p: number, t: number): void {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (W < 2 || H < 2) return;

      const mobile = W < 720;
      const padX = Math.max(20, W * 0.07);
      const left = padX;
      const right = W - padX;
      const yAxis = H * 0.82;
      const mStart = H * (mobile ? 0.67 : 0.68);
      const mEnd = H * (mobile ? 0.5 : 0.47);
      const half0 = H * 0.011;
      const half1 = H * (mobile ? 0.125 : 0.145);

      const xAt = (u: number) => left + (right - left) * u;
      const rise = (u: number) => 1 - Math.pow(1 - u, 2.05);
      const med = (u: number) => mStart + (mEnd - mStart) * rise(u) + Math.sin(u * Math.PI * 2.1) * H * 0.011 * Math.sin(u * Math.PI);
      const half = (u: number) => half0 + (half1 - half0) * Math.pow(u, 1.35);
      const upper = (u: number) => med(u) - half(u);
      const lower = (u: number) => med(u) + half(u);

      const drawU = clamp((p - 0.05) / 0.7, 0, 1);
      const endU = Math.max(0.002, drawU);
      const bandAlpha = smoothstep(p, 0.28, 0.82);
      const axisAlpha = smoothstep(p, 0.5, 0.94);
      const steps = 44;

      // 80% band fill, revealed left to right as particles converge.
      if (bandAlpha > 0.01 && drawU > 0.002) {
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const u = (endU * i) / steps;
          const x = xAt(u);
          const y = upper(u);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let i = steps; i >= 0; i--) {
          const u = (endU * i) / steps;
          ctx.lineTo(xAt(u), lower(u));
        }
        ctx.closePath();
        const fill = ctx.createLinearGradient(0, mEnd - half1 - H * 0.02, 0, yAxis);
        fill.addColorStop(0, "rgba(159,240,226,0.34)");
        fill.addColorStop(0.5, "rgba(140,168,255,0.22)");
        fill.addColorStop(1, "rgba(190,160,255,0.07)");
        ctx.globalAlpha = bandAlpha;
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.lineWidth = 1.3;
        ctx.strokeStyle = "rgba(205,220,255,0.5)";
        ctx.globalAlpha = bandAlpha * 0.85;
        for (const edge of [upper, lower]) {
          ctx.beginPath();
          for (let i = 0; i <= steps; i++) {
            const u = (endU * i) / steps;
            const x = xAt(u);
            const y = edge(u);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Median forecast line.
      if (drawU > 0.002) {
        ctx.save();
        ctx.lineWidth = 2.8;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        const line = ctx.createLinearGradient(xAt(0), 0, xAt(1), 0);
        line.addColorStop(0, "#9ff0e2");
        line.addColorStop(0.55, "#b9d2ff");
        line.addColorStop(1, "#d8b8ff");
        ctx.strokeStyle = line;
        ctx.shadowColor = "rgba(127,227,212,0.55)";
        ctx.shadowBlur = 16;
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const u = (endU * i) / 60;
          const x = xAt(u);
          const y = med(u);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Time axis with ticks.
      if (axisAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = axisAlpha;
        ctx.strokeStyle = "rgba(205,216,255,0.38)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left, yAxis);
        ctx.lineTo(right, yAxis);
        ctx.stroke();
        ctx.fillStyle = "rgba(205,216,255,0.55)";
        for (let i = 0; i <= 10; i++) {
          const x = xAt(i / 10);
          const major = i % 5 === 0;
          ctx.fillRect(x - 0.5, yAxis, 1, major ? 8 : 4);
        }
        ctx.restore();
      }

      // Data points: drift while scattered, settle onto the band edges and median as p rises.
      ctx.globalCompositeOperation = "lighter";
      for (const pt of particles) {
        const local = clamp((p - 0.06 - pt.delay * 0.2) / 0.56, 0, 1);
        const e = easeInOut(local);
        const drift = 1 - e;
        const sx = pt.sx * W + Math.sin(t * 0.5 + pt.ph) * 9 * drift;
        const sy = pt.sy * H + Math.cos(t * 0.42 + pt.ph * 1.4) * 9 * drift;
        const tx = xAt(pt.u);
        const ty = pt.kind === 0 ? upper(pt.u) : pt.kind === 1 ? lower(pt.u) : med(pt.u);
        const x = sx + (tx - sx) * e;
        const y = sy + (ty - sy) * e;
        const tw = 0.78 + 0.22 * Math.sin(t * pt.tw + pt.ph);
        const s = pt.r * (9 + 3 * e) * (0.82 + 0.25 * tw);
        ctx.globalAlpha = Math.min(1, pt.a * (0.55 + 0.45 * e) * tw);
        ctx.drawImage(sprites[pt.c], x - s / 2, y - s / 2, s, s);
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;

      // Bright head on the median line.
      if (drawU > 0.002) {
        const hx = xAt(endU);
        const hy = med(endU);
        const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 26);
        glow.addColorStop(0, "rgba(230,255,250,0.95)");
        glow.addColorStop(0.25, "rgba(127,227,212,0.55)");
        glow.addColorStop(1, "rgba(127,227,212,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(hx, hy, 26, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function frame(now: number): void {
      raf = 0;
      if (!running) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      time += dt;
      displayed += (target - displayed) * (1 - Math.exp(-dt * 9));
      if (Math.abs(target - displayed) < 0.0006) displayed = target;
      setPeakState(displayed);
      draw(displayed, time);
      raf = requestAnimationFrame(frame);
    }

    function sync(): void {
      const should = inView && !document.hidden && !reduced;
      running = should;
      if (should && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      } else if (!should && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }

    function onScroll(): void {
      if (reduced) return;
      target = readTarget();
      sync();
    }

    function onVisibility(): void {
      sync();
    }

    function onReduceChange(): void {
      reduced = mqReduce.matches;
      if (reduced) {
        running = false;
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        target = 1;
        displayed = 1;
        setPeakState(1);
        draw(1, 0);
      } else {
        target = displayed = readTarget();
        setPeakState(displayed);
        draw(displayed, 0);
        sync();
      }
    }

    function rebuild(): void {
      if (!measure()) return;
      seed();
      if (reduced) {
        target = 1;
        displayed = 1;
        setPeakState(1);
        draw(1, 0);
      } else {
        target = readTarget();
        displayed = target;
        setPeakState(displayed);
        draw(displayed, 0);
      }
    }

    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        inView = e ? e.isIntersecting : true;
        if (inView && !reduced) target = readTarget();
        sync();
      },
      { rootMargin: "40px" },
    );
    io.observe(section);

    const ro = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        rebuild();
        sync();
      }, 80);
    });
    ro.observe(cv);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    mqReduce.addEventListener("change", onReduceChange);

    rebuild();
    sync();

    return () => {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      mqReduce.removeEventListener("change", onReduceChange);
    };
  });
</script>

<canvas bind:this={canvas} class="fx-canvas" aria-hidden="true"></canvas>
