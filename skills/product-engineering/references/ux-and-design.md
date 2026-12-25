# UX, UI, and design system

Version 1.0 · Foundations are methodology (heuristics, principles); WCAG 2.2 AA is
the verifiable benchmark. No invented SUS scores or user interviews.

## 1. Review benchmark

| Source | Type | Use |
|---|---|---|
| **WCAG 2.2 AA** | Standard (W3C) | verifiable: contrast 4.5:1, keyboard, visible focus, labels, errors, reflow |
| **EN 301 549 V4.1.1** | harmonized standard | relevant only when BFSG/EAA scope applies |
| **ISO 9241-210** | Standard (Human-Centred Design) | process: usage context → requirements → design → evaluation |
| **Nielsen 10 heuristics** | Guideline | review checklist (see §3) |
| **Laws of UX** (Fitts, Hick, Jakob, Miller, Prägnanz) | Principles | justify layout/interaction decisions |
| **Gestalt principles** | Principles | grouping, proximity, similarity |
| **Cognitive Load Theory** | Principle | progressive disclosure, chunking |
| **Atomic Design / Design Tokens** | Methodology | reuse instead of new variants |
| **HEART** | Methodology | success measures — real data only |
| **SUS** | Methodology | real study only; never estimate |

## 2. States are mandatory (not decoration)

Every view that loads or writes data needs evidence for: **loading** (skeleton or
spinner without layout shift) · **empty** (explanation + next step) · **error**
(what happened, what to do, retry) · **success/feedback** (what changed) ·
**partial/degraded** (offline, stale data) · **long content** (overflow, scrolling,
truncation with access to full text). A missing state is a finding, not a “nice to
have”.

## 3. Review checklist (fast, reproducible)

| # | Check | How |
|---|---|---|
| 1 | System status visible? (loading/saving/failed) | UI run |
| 2 | User's language? (no internal terms, consistent terminology) | read text |
| 3 | Control: undo, cancel, revert for destructive actions | click path |
| 4 | Consistency: same action → same pattern/icon/word | compare views |
| 5 | Error prevention: confirmation only where needed, validation before submit | form |
| 6 | Recognition over recall (keep context visible) | flow |
| 7 | Efficiency: unnecessary clicks/dialogs removed | count steps |
| 8 | Error message: cause + solution, no stacktrace | provoke error |
| 9 | Help/docs reachable in context | view |
| 10 | Keyboard: everything reachable, visible focus, no trap, ESC closes | keyboard only |
| 11 | Screen-reader names for icons/buttons, correct `aria-*` | axe + manual |
| 12 | Contrast/color independence (status not conveyed by color alone) | axe + visual |
| 13 | Responsive/reflow at 320 px, 200% zoom, no horizontal scrolling | viewport |
| 14 | Dark mode: consistent contrast and semantics | theme switch |
| 15 | Design-system consistency: tokens instead of individual values | code + UI |
| 16 | Perceived performance: no layout shift, no flicker | run |
| 17 | No false claims (state, progress, “saved”) | run |
| 18 | Localization: no hardcoded strings, correct plurals/formats | code |

## 4. Design system (lightweight)

- **Tokens:** colors (semantic: `surface`, `danger` — not `#ff0000`), spacing
  (scale), typography (role>size), radii, shadows, motion.
- **Components:** exactly one implementation per role (button, input, dialog,
  toast, table). A second variant needs a reason; otherwise merge it.
- **Documentation:** when to use each component, its states, do/don't.
- **Enforcement:** tokens instead of raw values in code (checkable with grep); new
  raw colors are a finding.

## 5. Accessibility as a gate

`axe-core` run (present in the project) + manual checks axe does not cover:
keyboard order, focus visibility, screen-reader intelligibility of status changes,
error-message comprehensibility, time limits, motion/animation
(prefers-reduced-motion).

## 6. Reviews without live access

When no running app/screenshots are available: state the finding based on code and
mark it **not visually verified**. Make no claim that something “looks clean”
without seeing it.

## 7. Local-first UX (specific)

Make offline state visible · explain sync conflicts and make them resolvable ·
show “saved locally” honestly · make export/backup a first-class feature · no
blocking network dependency in the startup path.
