# Receipt: third-party design and diagram skills installed (planner, 6 Dec 2026)

**Decision.** The owner asked for three skill sets: art direction for the web app, landing-page work and interactive graphs. The planner reviewed each repository before installing. Project-local copies went into `.claude/skills/` (Claude Code) and `.agents/skills/` (Codex). They are installed on this machine only and excluded from Git through `.git/info/exclude`, because two of them carry large asset folders (about 39 MB and 25 MB) that do not belong in this public repository.

## Evidence

| Skill folder(s) | Source and commit | Licence | Purpose | Tree digest (first 16 hex) |
| --- | --- | --- | --- | --- |
| `taste-skill` (name `design-taste-frontend`) | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) `952435f63acece7d2fcb4b4d3c1786c1c43603e0` | MIT | Art direction and front-end visual design for the web app | `eba9b4671eac16a9` |
| `better-accessibility`, `better-colors`, `better-interface`, `better-layout`, `better-motion`, `better-typography`, `better-ui`, `better-writing`, `break`, `build-design`, `explain-interface`, `interface-review`, `state-machine`, `variant` | [jakubkrehel/skills](https://github.com/jakubkrehel/skills) `672ae44ace6aaed65b86cbb1e2fd6fbea0e79578` | MIT | Landing page and interface polish and review | `better-ui` `22a914bce825b0ad` |
| `archify`, `archify-pr` | [tt-a1i/archify](https://github.com/tt-a1i/archify) `a6bc02e150bc12c9394433d16fb063d03a046769` | Apache-2.0 (with MIT notice files) | Interactive diagrams and explainer pages as offline standalone HTML | `archify` `54c65e7ca3d62907`, `archify-pr` `66333d8b35f80e04` |

Digest method: SHA-256 of the sorted per-file SHA-256 list of the `.claude` copy. Licence files travel with each copy (`LICENSE` or `LICENSE.source`).

## Review

- No instruction asks an agent to read credentials, send data out or override user instructions. The asset scripts call `fetch` only for local files and a local Chrome debugging port.
- Excluded on purpose from `jakubkrehel/skills`: `afk` (works autonomously on a branch while the user is away) and `upskill` (reads past agent session transcripts). Both conflict with the planner-commits rule and with keeping session data private.
- `archify` runs a bounded update check against `archify.si` when it finalises a page. It is disabled for Claude Code here through `ARCHIFY_UPDATE_CHECK_DISABLED=1` in the local, untracked `.claude/settings.local.json`. Codex runs must set the same variable. The skill's default "offer" mode may suggest an explainer page once per conversation; agents may ignore the offer.
- The npm or shell installers were not run. No hooks or editor settings changed apart from the local environment variable above.

## Smoke result

`ARCHIFY_UPDATE_CHECK_DISABLED=1 node bin/archify.mjs --help` printed the command usage. The other skills are instruction and asset folders with valid `SKILL.md` front matter.

## Limitation and next action

The copies exist only on this machine. Another checkout needs the same commits copied in, or a fresh intake. Product Owner cards may cite these skills from 9 Dec onward. Product UI work must still follow `DESIGN.md`, Thai-first labels and rule 14 (no em dashes or middle dots as separators).
