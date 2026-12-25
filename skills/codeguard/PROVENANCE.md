# CodeGuard — Provenance & Update Record

| Field | Value |
|---|---|
| Upstream | https://github.com/cosai-oasis/project-codeguard (official COSAI/OASIS organization) |
| Subtree | `skills/codeguard` (native Agent Skill, agentskills.io format) |
| Commit | `1da7e109679306267fab779126a566c1d237fd20` |
| Commit date | 2026-11-18 16:27:31 -0500 |
| Skill version (frontmatter) | 1.5.0 |
| Retrieved | 2026-11-25 |
| License | CC-BY-4.0 (Attribution 4.0 International) — attribution in `LICENSE.md` |
| Rules | 23 files: 20 × `codeguard-0-*`, 3 × `codeguard-1-*` |
| Local modifications | **none** — content is byte-identical to the upstream subtree (diff-verified 2026-11-25) |

## Boundary with the old repository

The former `project-codeguard/rules` repository is **not** used. Checked on
2026-11-25: no references to `project-codeguard/rules` in local configurations.
The sole source is `cosai-oasis/project-codeguard`.

## Update procedure (reproducible, no auto-update)

```bash
git clone --depth 1 https://github.com/cosai-oasis/project-codeguard.git /tmp/cg
cp -r /tmp/cg/skills/codeguard/. ~/.agents/skills/codeguard/
cp /tmp/cg/LICENSE.md ~/.agents/skills/codeguard/LICENSE.md
git -C /tmp/cg rev-parse HEAD   # record the new commit here
diff -r /tmp/cg/skills/codeguard ~/.agents/skills/codeguard
```

Rules: (1) update only after reviewing the upstream diff (rules are security
content, not code). (2) No uncontrolled auto-update. (3) Never make local changes
in the upstream subtree; use a separate file (e.g. `PROJECT-NOTES.md`) — otherwise
the integrity check is worthless. (4) After updating, check the frontmatter version
and record it here.

## Integrity check

```bash
git clone --depth 1 https://github.com/cosai-oasis/project-codeguard.git /tmp/cg-check
diff -r /tmp/cg-check/skills/codeguard ~/.agents/skills/codeguard
# Expected: only PROVENANCE.md/LICENSE.md differ
```
