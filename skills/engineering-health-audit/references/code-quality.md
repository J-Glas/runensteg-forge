# Code quality and maintainability

The engine detects structural signals; this file is about judging them. A 200-line
function that is a straight-line data transform is not the same defect as a 60-line
function with nine branches.

## 1. Structural signals the engine produces

| Rule | Threshold | What it actually indicates |
|---|---|---|
| `builtin.quality.high-complexity` | ≥11 decisions (medium), ≥20 (high) | testability cost; count is an approximation of cyclomatic complexity |
| `builtin.quality.long-function` | >80 lines | mixed responsibilities |
| `builtin.quality.deep-nesting` | brace depth ≥5 | hidden control flow; prefer guard clauses |
| `builtin.quality.duplicate-implementation` | normalised body ≥60 chars, identical hash | copy-paste divergence risk |
| `builtin.quality.ts-any` | `as any` / `: any` | type safety bypassed |
| `builtin.quality.todo-debt` | TODO/FIXME/HACK | untracked debt |
| `builtin.quality.debug-output` | `console.log` outside tests | log hygiene |
| `builtin.quality.placeholder-implementation` | "not implemented", `NotImplementedError` | unfinished code path |
| `builtin.quality.phantom-dependency` | import not in the manifest | hallucinated or missing dependency |

Thresholds are approximations and are documented as such. Never present them as a
formal metric; a scanner with a real parser (ESLint `complexity`, Radon, PMD) is
better where it exists.

## 2. AI-generated code: the failure modes worth hunting

These are the patterns that survive tests and reviews because they look finished:

1. **Hallucinated APIs** — a method that does not exist on the installed version, a
   package that is not published, a config key that is ignored. Verify against the
   installed version's types or docs; do not trust the call site.
2. **Phantom dependencies** — the import works only because a transitive dependency
   happens to be hoisted. The engine flags undeclared imports precisely for this.
3. **Duplicate implementations** — a second `normalize()`, `retry()`, `formatDate()`
   next to the existing one, because the agent did not search first.
4. **Placeholder success** — `return { ok: true }` with no work behind it, a stub that
   silently reports success, a `catch` that returns the default value.
5. **Fake tests** — asserting `typeof x === 'function'`, `expect(true).toBe(true)`,
   a test that mocks the very thing under test, `it.only` committed.
6. **Silent failure** — empty catch, `.catch(() => {})`, `except: pass`, logging and
   continuing where the caller needed to know.
7. **Spec drift** — a feature described as implemented in docs/changelog/UI but not
   wired up. Cross-check the claim against the code path.
8. **Pattern noise** — three different error shapes, two logging styles, four HTTP
   clients, introduced by successive agents. Consistency is a maintainability asset.
9. **Comment inflation** — restating the code, or a comment that contradicts it.
10. **Unnecessary rewrite** — new code that re-implements a working module. Check
    `git log` for a predecessor before praising a "clean" new file.

## 3. Judgement calls

- **Duplication**: three similar lines are cheaper than a premature abstraction. Three
  similar *behaviours* with a shared rule are a defect.
- **Abstraction**: an interface with one implementation and no test double is usually
  noise. Say so, at `low` severity.
- **Naming/consistency**: report only where it costs comprehension or invites bugs
  (e.g. `timeout` in seconds here and milliseconds there).
- **Dead code**: prove it. An "unused" export may be a public API or used by a plugin.
  `knip` or the compiler can confirm; a grep alone cannot.
- **Comments**: a missing comment is a finding only where intent is unrecoverable.

## 4. Coupling and cohesion

Look for: cycles between modules (`dependency-cruiser`, `madge`, import graphs),
feature code reaching into another feature's internals, a "utils" module that
everything imports, god objects, and anemic wrappers that only forward calls.

Architecture-boundary violations belong in `architecture.md`; report them once.

## 5. Documentation debt (kept minimal on purpose)

Verify that install/build/run instructions still work, that documented commands exist
in the manifest, that the documented entry point matches `main`/`bin`, and that
environment variables named in docs are the ones the code reads. That is the
high-value 20%; a full docs rewrite is not an audit deliverable.

## 6. Reporting

One finding per cause, not per symptom. If twelve files share one duplicated helper,
that is one finding with twelve locations in the evidence, not twelve findings.
Always give: file:line, why it matters here, the smallest correct fix, and how to
verify the fix (a test name, a command, a diff of a metric).
