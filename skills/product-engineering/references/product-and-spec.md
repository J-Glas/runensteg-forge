# Product, prioritization & specification

Version 1.0 · Everything here is **methodology**, not a standard. Apply adaptively;
no ceremony without decision impact. Numbers without user data are assumptions
and are labelled as such.

## 1. Problem clarification (before any solution)

| Question | Why |
|---|---|
| What concrete problem, in which situation? | prevents solution fixation |
| Who has it, how often, how painful? | frequency × pain = value |
| What does the person do today instead? | alternatives are the benchmark |
| How is success recognized (observably)? | otherwise there is no “done” |
| What happens if we **do not** build it? | not building is an option |

**Jobs to Be Done:** “When I am in \<situation\>, I want \<motivation\>, so that
\<expected outcome\>.” One job, not a fictional persona.

## 2. Prioritization (toolbox, not dogma)

| Method | When | Pitfall |
|---|---|---|
| **RICE** (Reach × Impact × Confidence / Effort) | compare many candidates | confidence is an estimate → label it |
| **WSJF** (Cost of Delay / Job Size) | when delay costs money | CoD without data = assumption |
| **MoSCoW** | scope negotiation within a release | “Could” becomes a wish list |
| **Kano** | understand satisfaction effects | needs real user research |
| **Impact/Effort matrix** | quick triage | tempts “quick wins” without strategy |
| **Cost of Delay / CD3** | ordering when time is scarce | numbers only with evidence |
| **Pareto** | focus on the 20% of impact | do not ignore the rest if it carries risk |
| **Opportunity Solution Tree** | discovery structure (goal → opportunities → solutions → tests) | a tree without tests is opinion |
| **Double Diamond** | problem space before solution space | not phase theatre |
| **Value Proposition Canvas** | problem ↔ solution fit | canvas does not replace conversation |
| **Lean Startup / Build–Measure–Learn** | high uncertainty, cheap tests possible | “MVP” ≠ unfinished product |
| **ODI** | when customer requests are superficial | costly, only for major decisions |
| **Story Mapping** | release slice along user flow | cards without acceptance criteria are decoration |

**Assessment dimensions (always together):** value (frequency × pain × reach) ·
effort (build **+** maintenance **+** operations) · risk (security, privacy, law,
reliability) · strategy (does it fit the product?) · alternatives (is there reuse
or a no-build option?).

## 3. Feature bloat detection

A feature is suspicious when: it is a second variant of an existing element · it
only looks “complete” · nobody described it before it was built · it creates
configuration without variation · it permanently costs data or attention · it has
no observable success. Consequence: shrink, merge, or remove — do not expand.
Do not remove existing owner-requested functions solely because of a score; a
proposal + rationale is enough.

## 4. Specification-Driven Development

### System choice (a decision, not a menu)

| Option | Status | Suitability |
|---|---|---|
| **Existing project convention** (e.g. `docs/ANFORDERUNGEN.md` as single source of truth) | project-internal | **first choice** when present — no second system alongside it |
| **GitHub Spec Kit** (`github/spec-kit`, MIT, actively maintained) | verified 2026-11-25 | good for new projects, CLI-driven (`/specify`, `/plan`, `/tasks`) |
| **OpenSpec** (`Fission-AI/OpenSpec`, MIT, actively maintained) | verified 2026-11-25 | good for change specs (“change proposals”) in existing repositories |
| Gherkin/BDD | tool | domain language and acceptance tests, not every story |
| ADR | practice | architecture decisions, ≤ 1 page each |

**Rule:** exactly one specification system per project. Introduce a second only
if the first demonstrably does not work — and then replace the first, do not
supplement it.

### Minimum specification content (L2+)

Problem · goal · user need (label assumptions) · functional requirements ·
non-functional requirements (performance, security, privacy, a11y) · acceptance
criteria (verifiable, not “user-friendly”) · edge cases · **non-goals** ·
dependencies · architecture decision (ADR reference) · test strategy · rollback ·
Definition of Done.

At L1: one goal sentence + 2–4 verifiable criteria in the commit/task suffice.

### Traceability (lightweight)

Requirement ID → implementing file/route → test → documentation section.
Check after implementation: does the code meet the criteria **demonstrably**
(test/run), or only apparently (code present)?

## 5. Definition of Ready / Done

**Ready** (L2+): problem and goal clear, acceptance criteria verifiable, risks
named, dependencies known, effort roughly estimated, specification present (or a
deliberate L1 decision not to write one).

**Done:** criteria evidenced by test/run · gate status reported · documentation
current · rollback known · no new Blocking findings · commit(s) atomic.
