# Receipt: HyperFrames skills installed (planner, 29 Nov 2026)

**Decision.** The owner proposed HyperFrames for animation and motion. Installed the `hyperframes`, `hyperframes-cli` and `hyperframes-registry` skills project-local for Claude Code (`.claude/skills/`) and Codex (`.agents/skills/`). Planner scope: use HyperFrames to render deterministic video (the 90-second demo clip, landing hero and signature-moment loops as MP4 or WebM). Live interface motion on the landing page and in the app stays in CSS and the app framework, because pre-rendered video is heavier and cannot respond to the user.

**Evidence.**
- Source: [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) at commit `66278ba4cb2145d3f1d2094032a383c46dc303a4`. Licence Apache-2.0. Requires Node 22 or newer; renders with headless Chromium and FFmpeg.
- GitHub tarball SHA-256: `ab1d96b7d210979959c2c72581e9642faf1d117c29fbfc51ec894dbb48c938e0`.
- Tree digest of the three `.claude` skill folders (SHA-256 of sorted per-file SHA-256 list, first 16 hex): `2cc2113c5c0f6402`.
- Installed by copying skill folders only; `npx skills add` was not run.

**Rules for agents.**
- Telemetry off: set `HYPERFRAMES_NO_TELEMETRY=1` and do not run `npx hyperframes events`. The owner has not agreed to usage notes.
- No HeyGen paid features, avatars, hosted models or account sign-in without an owner envelope. Voice for the demo clip is Gemini TTS with the owner's key, later.
- GSAP is used inside compositions; its licence is GSAP's own no-charge licence, not OSI. Record it in the rights inventory if any composition ships.

**Limitation.** Not yet smoke-rendered on this machine.

**Next action.** MW-LANDING may use it for hero and signature-moment loops; the demo clip card uses it after the product is built.
