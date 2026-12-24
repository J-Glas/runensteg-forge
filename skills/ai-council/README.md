# ai-council — portable engineering decision skill

One canonical, vendor-neutral core (`SKILL.md` + `references/`), optional
per-harness adapter docs (`adapters/`), zero mandatory dependencies.

## Layout

    ai-council/
    ├── SKILL.md                          ← canonical source of truth (Agent Skills-style frontmatter)
    ├── references/                       ← loaded progressively, on demand
    │   ├── decision-protocol.md
    │   ├── expert-roles.md
    │   ├── decision-record-template.md
    │   └── examples.md
    ├── adapters/                         ← optional, documentation only, never auto-applied
    │   └── (mistral-vibe, claude-code, codex, opencode, pi, cline, gemini-cli, cursor, markdown-integration)
    └── README.md

## Install / activate

- **Mistral Vibe (verified):** already at `.vibe/skills/ai-council/` for this
  project; for global use copy the directory to `~/.vibe/skills/ai-council/`.
  Load via the `skill` tool or `/ai-council`.
- **Other harnesses:** see `adapters/<name>.md`; each is a copy-and-activate
  instruction. Status (verified vs. theoretical) is stated per adapter.
- **No skill support:** see `adapters/markdown-integration.md` — inject
  `SKILL.md` as ordinary Markdown instructions.

## Validation

Core methodology tested independently of any harness (workflow, levels,
scoring, records in `references/examples.md`). Harness compatibility is
claimed only where marked VERIFIED.

## Scope

Supplementary only — no change to permissions, approvals, ownership, or
verification requirements. Simulated perspectives are labeled as simulated.

## Removal

Delete the `ai-council/` directory wherever it was installed.
