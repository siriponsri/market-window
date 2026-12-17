# Third-party notices and dependency audit

- AstroWind v1.0.0-beta.65, revision `8d0090f933b71439c02956f7e8d30d41de804832`, MIT. See [LICENSE.md](LICENSE.md) and https://github.com/arthelokyo/astrowind/releases/tag/v1.0.0-beta.65. This is a modified static scaffold, not the original widget suite. Package integrity hashes are in `package-lock.json`.
- Font Awesome Free 7.2.0: the local download SVG is CC BY 4.0; fonts are SIL OFL 1.1 and code is MIT. No Font Awesome webfont is used. Attribution: Font Awesome Free 7.2.0 icons, CC BY 4.0. Copyright Fonticons, Inc. Source: https://github.com/FortAwesome/Font-Awesome/blob/7.2.0/svgs/solid/download.svg; SHA-256 `bf44d048f04a4e70140c584b611b05354660c62dc3d4a48a44e9313398d790da`.
- Source Sans 3 and Noto Sans Thai are locally hosted under SIL OFL 1.1; see their respective licence texts in `public/fonts/`.

## Audit, 17 December 2026

The initial lockfile reported 13 affected packages: astro, css-what, css-select, svgo, devalue, js-yaml, semver, sharp, smol-toml, source-map-js, undici, vite and zod. These are build tooling, not shipped runtime packages in this static site. The site emits static HTML, CSS, fonts and images. `npm audit fix` and Astro 7.5.2 reduced the report to four moderate build-only packages: astro, svgo, css-select and css-what. The remaining css-what advisories are GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942 and GHSA-9j36-46c5-8qff, propagated through css-select and svgo to Astro. The npm suggested forced fix would downgrade Astro to 5.15.9, so it was not applied. Build dependencies are explicitly devDependencies. `npm audit --omit=dev` reported zero vulnerabilities. This classification does not establish that generated markup is immune to application-level flaws.
