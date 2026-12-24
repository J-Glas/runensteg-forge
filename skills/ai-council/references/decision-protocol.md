# Decision Protocol (core, harness-neutral)

1. **Frame.** Decision as a question; hard constraints (permissions, policies,
   project requirements, ownership) listed separately from preferences.
2. **Evidence.** Code, tests, docs, ADRs, conventions. Verified facts vs.
   explicit assumptions.
3. **Alternatives.** 2–4 options including deferral.
4. **Level.** 0–3 per SKILL.md.
5. **Perspectives.** Relevant lenses from `expert-roles.md`; real subagents
   if supported, else sequential simulated lenses (label them as such).
6. **Challenge.** Devil's Advocate: assumptions, failure modes, unnecessary
   complexity.
7. **Score.** 1–5 per criterion, weighted: correctness 25, security/privacy 20,
   maintainability 15, reliability 15, user value 10, performance 10, cost 5.
   Hard-constraint violations disqualify before scoring.
8. **Arbitrate.** Highest-evidence option; ties → simpler/safer/reversible.
   Rationale in 2–4 sentences.
9. **Record.** Material decisions → `decision-record-template.md`.
10. **Execute & verify.** Validate against acceptance criteria; on failure,
    root-cause and loop to step 3 with bounded retries.

## Anti-patterns

- Level 3 deliberation on trivial changes.
- Passing off simulated perspectives as independent agents.
- Scoring options that violate hard constraints.
- Escalating decisions the evidence already settles.
- Claiming verification that was not performed.
