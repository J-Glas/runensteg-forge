# AI Council Method (universal)

Use for every significant decision: architecture, dependencies, security model,
platform strategy, migrations, release approach. Scale effort to risk (a one-line fix
needs no council; a data-model change does).

1. **Investigate first** — read the actual implementation; no decisions from READMEs.
2. **Frame the decision** — one sentence, plus what breaks if it is wrong.
3. **Generate alternatives** — at least two serious candidates.
4. **Deliberate as separated perspectives** (a single model must label itself as such;
   independent agents when the harness supports them):
   - Architect (correctness, maintainability)
   - Security (threat surface, abuse)
   - Privacy (data flow, consent)
   - Operator (deployment, cost, rollback)
   - Devil's advocate (tries to break the favorite)
5. **Record verbatim**: chosen option, rejected options WITH reasons, open
   disagreements (do not manufacture consensus), red lines.
6. **Bind conditions**: what must be true for the choice to stay valid; revisit
   triggers.
7. **Verify independently**: an implementation is reviewed against the recorded
   decision; the implementer is not the sole judge.

Output format (one file per decision in `docs/ADR/`): context → options → decision →
consequences → red lines → verification evidence.
