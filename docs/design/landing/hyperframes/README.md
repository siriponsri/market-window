# Dossier loop (HyperFrames source)

A 10 second, 1280x720, 30 fps deterministic loop of the sample dossier: two dates with the uncovered gap, then an agent filling a competitor table, then the version number changing. All values are labelled sample data.

- Tool: HyperFrames 0.9.106 (Apache-2.0), run with `HYPERFRAMES_NO_TELEMETRY=1` and the skill launcher. Telemetry, sign-in and paid features were not used.
- Composition: `index.html` (root, 10 s) mounts `compositions/dossier.html`. Fonts are in `assets/fonts` (SIL OFL 1.1, see `../fonts/LICENSES.md`).
- GSAP 3.15.0 is loaded from a CDN at render time only. It is not shipped in the page. GSAP has its own no-charge licence, not an OSI licence.
- Render: `npx hyperframes@0.9.106 render --format mp4 --quality looks -o ../media/loop.mp4` (and `--format webm` for `loop.webm`).
- Check: `npx hyperframes@0.9.106 check` reported 0 errors and 0 warnings on lint, runtime, layout, motion, contrast and craft.
- Not committed: `.hyperframes/` history, renders and `node_modules/`.
