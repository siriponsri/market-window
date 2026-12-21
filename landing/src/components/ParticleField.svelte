<script lang="ts">
  import { onMount } from "svelte";

  let canvas: HTMLCanvasElement | undefined = $state();

  onMount(() => {
    if (!canvas) return;
    const ctxOrNull = canvas.getContext("2d");
    if (!ctxOrNull) return;
    const ctx: CanvasRenderingContext2D = ctxOrNull;
    const cv: HTMLCanvasElement = canvas;

    type Particle = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      a: number;
      c: number;
      ph: number;
      tw: number;
      sway: number;
    };

    const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mqFine = window.matchMedia("(pointer: fine)");

    const palette: Array<[number, number, number, number]> = [
      [226, 232, 255, 0.7],
      [150, 220, 255, 0.18],
      [160, 238, 222, 0.1],
      [255, 138, 108, 0.032],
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

    let W = 0;
    let H = 0;
    let DPR = 1;
    let particles: Particle[] = [];
    let raf = 0;
    let last = 0;
    let time = 0;
    let inView = true;
    let running = false;
    let reduced = mqReduce.matches;
    const pointer = { x: -9999, y: -9999 };

    function countFor(width: number): number {
      if (width <= 560) return 300;
      if (width < 1000) return 520;
      return 900;
    }

    function pickColor(): number {
      const roll = Math.random();
      if (roll < 0.035) return 3;
      if (roll < 0.24) return 2;
      if (roll < 0.42) return 1;
      return 0;
    }

    function seed(): void {
      const n = countFor(W);
      particles = new Array<Particle>(n);
      for (let i = 0; i < n; i++) {
        particles[i] = {
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 7,
          vy: (Math.random() - 0.5) * 5 - 1.4,
          r: 0.72 + Math.random() * Math.random() * 2.1,
          a: 0.35 + Math.random() * 0.6,
          c: pickColor(),
          ph: Math.random() * Math.PI * 2,
          tw: 0.35 + Math.random() * 0.9,
          sway: 2 + Math.random() * 6,
        };
      }
    }

    function measure(): boolean {
      const r = cv.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      W = r.width;
      H = r.height;
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * DPR);
      cv.height = Math.round(H * DPR);
      return true;
    }

    function draw(): void {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      for (const p of particles) {
        const tw = 0.72 + 0.28 * Math.sin(time * p.tw + p.ph);
        const s = p.r * 9 * (0.82 + 0.3 * tw);
        ctx.globalAlpha = Math.min(1, p.a * tw);
        ctx.drawImage(sprites[p.c], p.x - s / 2, p.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }

    function step(dt: number): void {
      time += dt;
      const R = 150;
      const react = mqFine.matches && !reduced;
      const m = 36;
      for (const p of particles) {
        p.x += (p.vx + Math.sin(time * 0.22 + p.ph) * p.sway * 0.35) * dt;
        p.y += (p.vy + Math.cos(time * 0.19 + p.ph * 1.3) * p.sway * 0.3) * dt;
        if (react) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R * R && d2 > 0.5) {
            const d = Math.sqrt(d2);
            const f = (1 - d / R) ** 2;
            p.x += (dx / d) * f * 70 * dt;
            p.y += (dy / d) * f * 70 * dt;
          }
        }
        if (p.x < -m) p.x = W + m;
        else if (p.x > W + m) p.x = -m;
        if (p.y < -m) p.y = H + m;
        else if (p.y > H + m) p.y = -m;
      }
    }

    function frame(now: number): void {
      raf = 0;
      if (!running) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      step(dt);
      draw();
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

    function rebuild(): void {
      if (!measure()) return;
      seed();
      draw();
    }

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = cv.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
    };
    const onVisibility = () => sync();
    const onReduce = () => {
      reduced = mqReduce.matches;
      if (reduced) {
        pointer.x = -9999;
        pointer.y = -9999;
        draw();
      }
      sync();
    };

    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        inView = e ? e.isIntersecting : true;
        sync();
      },
      { rootMargin: "80px" },
    );
    io.observe(cv);

    let resizeTimer = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        rebuild();
        sync();
      }, 80);
    });
    ro.observe(cv);

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointermove", onPointer, { passive: true });
    mqReduce.addEventListener("change", onReduce);

    rebuild();
    sync();

    return () => {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointer);
      mqReduce.removeEventListener("change", onReduce);
    };
  });
</script>

<canvas bind:this={canvas} class="fx-canvas" aria-hidden="true"></canvas>
