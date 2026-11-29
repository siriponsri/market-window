# Receipt: impeccable design skill installed (planner, 29 Nov 2026)

**Decision.** The owner asked (D47) to redesign the visual direction with the impeccable skill. Installed project-local copies for Claude Code (`.claude/skills/impeccable/`) and Codex (`.agents/skills/impeccable/`).

**Evidence.**
- Source: [pbakaus/impeccable](https://github.com/pbakaus/impeccable) at commit `89dd7ea1627fa5a68fc528212293fa9e46ee8972`. Licence Apache-2.0. Skill version 4.12.0; engine VERSION 0.1.32.
- GitHub tarball SHA-256: `a00fbef71f538098959b946832cdf4c505de6aee5f339153e635b614ad4d1f80`.
- Tree digests (SHA-256 of sorted per-file SHA-256 list, first 16 hex): `.claude` copy `683978984aa49437`, `.agents` copy `4e14a5effb8aa575`.
- Smoke: the Windows launcher `scripts/impeccable.cmd --version` printed `4.12.0`.
- Installed by copying the skill folders only. The npm installer was not run, so no editor hooks or settings were changed.

**Limitation.** The launcher downloads a platform engine binary on first use and verifies it against `engine-checksums.txt`. The design hook is not enabled.

**Next action.** MW-VISUAL2 and MW-LANDING use the skill; MW-DOCS2 may use its `typeset` guidance.
