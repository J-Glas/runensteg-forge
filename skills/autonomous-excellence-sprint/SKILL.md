---
name: autonomous-excellence-sprint
description: Timed autonomous engineering sprints with a deterministic deadline, a persistent backlog, next-task selection and stagnation detection. Load when the user asks to work autonomously for a number of hours, to continue until done, or to maximise use of the remaining budget, or when a running sprint needs status, resume, stop or finalisation. Reads and writes one JSON state file; it never starts a model turn itself.
---

# Autonomous Excellence Sprint

A timed sprint fails for a boring reason: nothing outside the conversation knows that time is
still owed. This skill puts the deadline, the backlog and the "what next" decision into a file
that any turn can read, so the answer to *is the sprint still running?* is evidence, not memory.

## 1. The honest boundary

| Layer | Who owns it |
| --- | --- |
| Whether work is still owed | **this controller** — deterministic, zero model tokens |
| Which task comes next | **this controller** — priority, then stagnation |
| Whether a task may be retried | **this controller** — two identical failures end the attempt |
| Starting the next model turn | **the harness** — Vibe, Cline, Claude Code, … |
| Stopping a turn | the model, the harness, the user |

The controller cannot make a harness begin another turn. What it can do is make a premature
"done" detectable in the next turn, and keep the state that the next turn needs. Any harness that
can run a command at session start — a hook, a wrapper, a startup script — can surface
`sprint.mjs status` and `sprint.mjs next` without the model asking for it.

## 2. Commands

```
node ~/.agents/lifecycle/scripts/sprint.mjs <command> [flags]
```

| Natural language | Command |
| --- | --- |
| "work autonomously for the next 4 hours" | `start --duration 4h` |
| "optimise this project for 8 hours" | `start --duration 8h --mode performance` |
| "continue until all outstanding tasks are done" | `start --until-done` |
| "maximise productive use of my remaining tokens" | `start --duration 4h --mode max-utilization` |
| "what is the sprint doing?" | `status` |
| "what should be next?" | `next` |
| "keep going" | `resume` |
| "stop" | `stop --reason "..."` |
| "is this installed correctly?" | `doctor` |

Backlog: `add --id <ID> --priority <1-9> [--title "…"]`, `done --id <ID> [--commit <sha>]`,
`blocked --id <ID> --reason "…"`, `fail --id <ID> --fingerprint "<error signature>"`.

Exit codes: `0` ok, `1` blocked (deadline reached, stopped, nothing selectable), `2` usage.

State lives in `lifecycle/state/sprint.json` — machine-local, git-ignored on purpose. `SPRINT_NOW`
(ISO-8601) injects the clock so every scenario is reproducible; `SPRINT_STATE` moves the file.

The state records **whose** sprint it is. Two agent sessions on one machine share that file, and
without an owner the second `start` replaced the first sprint's deadline and backlog with no trace.
A named session (`SPRINT_OWNER`, or the harness session id) therefore cannot write into another
named session's backlog, and a refused take-over names the holder. An unattributed writer is still
allowed through — it cannot be told apart from anyone else — and `status` shows the owner so the
collision is visible before it costs work.

## 3. What the loop looks like in a turn

1. `sprint.mjs status` — read the phase. `work`, `finalize` (last 15 minutes), `expired`, `stopped`.
2. `sprint.mjs next` — take the task it hands out. If it exits `1`, either discover new work or
   finalise; an empty backlog is a prompt to look, not a reason to stop.
3. Work, verify, commit, push where authorised.
4. `sprint.mjs done --id <ID> --commit <sha>`.
5. On a failure: `sprint.mjs fail --id <ID> --fingerprint "…"`. The second identical fingerprint
   makes the task unselectable, which is the point — a different approach or a blocked marker.
6. In the `finalize` phase: stop starting work, run the verification pass, write the handover.

## 4. What it will not do

- No spending, no new provider, no visibility change, no force-push, no bypassed gate.
- No "until done" without a deadline: the unbounded mode keeps an eight-hour horizon, because an
  unbounded sprint is a forgotten one.
- No fabricated progress: a task is `done` because someone ran `done`, not because time passed.

## 5. Verification

```
node ~/.agents/lifecycle/tests/sprint.test.mjs   # 40 assertions, injected clock, temp state
node ~/.agents/lifecycle/scripts/sprint.mjs doctor
```
