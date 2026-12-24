# AGENTS.md — <project name>

Instructions for AI coding agents working in this repository. Replace every
`<placeholder>`; delete sections that do not apply.

## Project

- Purpose: <one sentence>
- Stack: <language, framework, runtime versions>
- Entry points: <main files / commands to run the app>

## Commands

- Install: `<install command>`
- Test: `<test command>` — must pass before any completion claim
- Lint/format: `<lint command>`
- Build: `<build command>`

## Rules

- Verify, do not claim: work is done when tests or inspected artifacts
  prove it, not when it looks plausible.
- Small, atomic commits with conventional messages (`feat:`, `fix:`,
  `docs:`, `chore:`). One concern per commit.
- Never commit secrets, tokens, or local configuration. Real values live in
  the environment or a private overlay; committed config uses placeholders
  (`*.example.*`).
- Ask before: publishing, deploying, spending, deleting, changing security
  settings, or sending anything externally.
- Prefer deterministic scripts over agent turns for repeatable checks.

## Layout

| Path | Contents |
| --- | --- |
| `<src/>` | <description> |
| `<tests/>` | <description> |
| `<docs/>` | <description> |

## Definition of done

1. Tests pass, lint clean.
2. Change verified against the acceptance criteria, evidence recorded.
3. Docs updated if behavior or interfaces changed.
