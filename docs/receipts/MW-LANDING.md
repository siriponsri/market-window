# Receipt: MW-LANDING (Product Owner, 29 Nov 2026)

**Decision.** Build the landing page as live CSS and a little JavaScript (hero card, scroll-scrubbed review budget, formulation catch, live agent table), with one HyperFrames-rendered loop and an EN/TH switch. Recommend HyperFrames for the 90-second demo clip, not for interface motion.

**Evidence.**
- Study: `docs/design/LANDING-STUDY.md` (references verified by headless load of t3.codes and traycer.ai; motion system; copy; HyperFrames comparison; five papers checked against Crossref).
- Prototype: `docs/design/landing/` (`index.html`, `landing.css`, `landing.js`, bundled OFL fonts, `media/loop.mp4` and poster, `hyperframes/` source, `shots/`, `checks/overflow-report.json`).
- Lighthouse 12.8.2 (single runs): mobile EN performance 99, accessibility 96 (hero caption sampled mid fade) and 100 on repeat, LCP 1.9 s, CLS 0.002; mobile TH 96 and 100, LCP 2.2 s, CLS 0; desktop 100 and 100. First load 126 KiB.
- Overflow check: 20 runs (5 widths, EN and TH, motion allowed and reduced), no horizontal scroll; one off-screen `content-visibility` artefact at 360 px.
- HyperFrames 0.9.106: `check` 0 errors, 0 warnings; 10 s 1280x720 loop, MP4 696 KB in 36.3 s, WebM 854 KB in 55.5 s (WebM not shipped). Telemetry off, no sign-in.
- Screenshots (EN and TH, 1440 and 390, under 600 KB), `landing-motion.webm` (561 KB, 48 s) and a filmstrip are in `docs/design/landing/shots/`.

**Limitations and failures.** Not tested with users; Thai copy needs a native review; no screen reader or device test; one Lighthouse run per configuration; the impeccable finish and motion reviewer subagents were not spawned (disclosed); detector reports only token drift against the later DESIGN.md plus two intentional items (the hatch, a false cramped-padding on the pinned section). Video text is English only and hidden below 640 px. Download links point to the repository until installers exist. GSAP is a render-time dependency of the loop with its own licence; add it to the rights inventory if the loop ships. HyperFrames' own skill text asks for a telemetry call; it was not run.

**Next action.** Planner reviews and commits; reconcile landing tokens with DESIGN.md or record the divergence; native Thai review; decide the release process for checksums; use HyperFrames for the demo clip card.
