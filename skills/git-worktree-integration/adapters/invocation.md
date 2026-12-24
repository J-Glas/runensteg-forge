# Manual invocation in each harness

The skill is canonical in `~/.agents/skills/git-worktree-integration` and linked into every
enabled harness root by `node ~/.agents/bin/sync.mjs sync`. Nothing below changes the
manual-only rule: a harness that loads the skill description still does not run it.

## Command shapes

| Intent | Command |
|---|---|
| default: integrate eligible branches | `/git-worktree-integration` → `gwi integrate --invoked` |
| read-only overview | `/git-worktree-integration status` → `gwi status` |
| read-only plan and conflicts | `/git-worktree-integration review` → `gwi review` |
| conflicts only | `/git-worktree-integration conflicts` → `gwi conflicts` |
| integrate | `/git-worktree-integration integrate` → `gwi integrate --invoked` |
| verify an integration worktree | `/git-worktree-integration verify` → `gwi verify` |
| promote a verified integration branch | `/git-worktree-integration promote` → `gwi promote --invoked` |
| cleanup recommendations | `/git-worktree-integration cleanup-plan` → `gwi cleanup-plan` |
| portfolio | `/git-worktree-integration all-projects [mode]` → `gwi all-projects <mode>` |
| recorded runs | `/git-worktree-integration history` → `gwi history` |

## Vibe (CLI and Desktop)

Skills in `~/.vibe/skills` are discovered at session start; the description states
manual-only, so the model offers the skill instead of using it. Invocation means the user
names it (`/git-worktree-integration`, "integrate my branches"). The shell equivalent is the
`gwi` launcher in `~/.agents/bin`.

## Oh My Pi

`~/.omp/agent/skills/git-worktree-integration` (junction into the canonical directory).
Invoke by naming the skill; the agent then runs `node ~/.agents/bin/gwi …`.

## Pi Coding Agent

No skill root is configured for Pi (`roots: []` in `sync/config.json`). Pi invokes the skill
by running the CLI directly:

```
node ~/.agents/bin/gwi review
```

That is a documented limitation, not a compatibility claim.

## Claude Code

`~/.claude/skills/git-worktree-integration` (junction). Invoke by name; the body of `SKILL.md`
and the CLI work unchanged.

## Cline, OpenCode, Antigravity, DeepSeek harness

Those harnesses are disabled or have no skill root in this installation. They can use the CLI
directly (`node ~/.agents/bin/gwi …`) and the Markdown reports it writes; native skill
discovery in them is **not verified**.

## Guard semantics in every harness

- `integrate`, `promote` and `all-projects integrate|promote` need `--invoked` or
  `GWI_INVOKED=1`; without it they exit 3 and change nothing.
- No harness, sync run or background process sets `GWI_INVOKED`.
- `status`, `review`, `conflicts`, `verify`, `cleanup-plan`, `history`, `doctor` and `guard`
  never need a token and never write to the repository.
