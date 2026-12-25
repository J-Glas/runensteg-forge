# Agentic Engineering — patterns, context, evaluation, cost

Version 1.0 · Concerns our own working method (harness, prompts, skills,
delegation, model choice). Basis: Anthropic “Building Effective Agents”
(https://www.anthropic.com/research/building-effective-agents) and context/harness
engineering practices. Everything here is **methodology**, not a standard.

## 1. When to use an agent at all

| Task | Tool |
|---|---|
| Deterministic, repeatable, verifiable | **Script/CI** (no agent) |
| Judgement needed, context must be read | **Agent** |
| Many independent subtasks | **Parallel subagents** |
| One task, long chain | **One agent with a plan** |

Rule: an agent that would replace a script is a source of errors with token costs.
Conversely, a script that needs judgement fails silently.

## 2. Patterns

| Pattern | Use | Cost/risk |
|---|---|---|
| **Prompt chaining** (fixed steps) | clear subtasks, validation per step | rigid when events take an unexpected turn |
| **Routing** | classify before processing (e.g. “security review” vs. “feature”) | wrong route → wrong tools |
| **Parallelization** (sectioning/voting) | independent reviews, counter-review | tokens × n, but genuine independence |
| **Orchestrator–Worker** | isolated subtasks | coordination overhead, context loss |
| **Evaluator–Optimizer** | iteratively improve quality (code→review→fix) | loop risk without a stop condition |
| **Plan-and-Execute** | multi-step changes | plan becomes stale when new findings appear |
| **Reflection** | self-critique before delivery | self-confirmation instead of critique when unstructured |
| **Progressive Disclosure** | load skills/references only when needed | wrong triggers → wrong rules |

## 3. Context engineering

- Context is a budget: load only what the decision needs (SKILL.md → reference file
  → detail file).
- Structure over volume: goal, constraints, evidence, open questions — not prose.
- References instead of copies: one canonical source, other locations point to it.
- Compress after completing a section: results as a file (plan/findings), not chat
  history.
- After compaction: artifacts (registers, plans) are the memory, not the
  conversation.

## 4. Tool and harness engineering

- Keep tools small and purpose-built; machine-readable output (`--json`) when an
  agent processes it further.
- Error messages include the next step (no stacktrace as UX).
- Deterministic tools for reproducibility; agents for judgement.
- Minimal permissions; no automatic approval expansion without need.
- Hooks/extensions only when they enforce a rule that would otherwise be
  forgotten — and then idempotent and fast.

## 5. Delegation

Delegate when: the subtask is independent, the result is concise (only the answer
is needed), the main agent's context would otherwise overflow, or a genuine
counter-review is wanted. Do not delegate when: the task needs whole-context
understanding, the result is one sentence, or coordination costs more than the
work. Every subagent gets: goal, inputs, success criteria, return format. Never
“just do this”.

## 6. Evaluation (reproducible, not claimed)

1. **Task set** from real project types: bugfix, feature, refactoring, architecture
   decision, security review, quality review, Git operation, merge conflict, skill
   discovery, test generation, documentation, recovery.
2. **Per task:** acceptance criteria, initial state (fixture), evaluation by
   **test/script**, not the agent's self-report.
3. **Metrics:** success rate (criteria met), tests green, regressions, security
   findings, runtime, tokens, cost, number of interventions, failed attempts.
4. **Fairness:** same fixtures, same time/token limits, no solution hints in the
   prompt, evaluation script immutable to the agent.
5. **Result:** compare configurations (model, reasoning depth, skills) with numbers;
   no improvement claim without measurement.
6. Public benchmarks are orientation only, never a basis for decisions.

## 7. Model and cost routing

- Reasoning depth by task risk: trivial/mechanical → low; architecture, security,
  law → high.
- Expensive model for judgement and planning, cheap for mechanical implementation —
  but only when quality was measured (a cheaper model that needs two rework passes
  costs more).
- Save tokens: hashes/caches instead of re-analysis, incremental checks, targeted
  greps instead of full-repository reads, filtered output (`head`, `--json` +
  selection).
- Record cost per validated feature / fixed bug, not tokens per response.
- No paid subscriptions/provider changes without an explicit owner decision.

## 8. Anti-patterns (observed or avoided in this infrastructure)

Unnecessary Council rounds for trivial tasks · two frameworks over the same
decision · rules in three copies · agents replacing scripts · claims without a run
· stopping after a partial implementation · repeating the same failed approach ·
context without structure · telemetry/network calls without need · endless
optimization loops without a stop condition.
