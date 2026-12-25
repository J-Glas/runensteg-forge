# Audit playbook — review dimensions and procedure

Version 1.0 · Order = return per unit of effort. Each dimension ends with evidence
(file:line, run, measurement) or “not reviewed + reason”.

## 0. Preparation

1. Inventory repositories/branches/worktrees and detect duplicates by hashing
   (`git rev-parse HEAD`; do not review identical file states twice).
2. Do **not** touch uncommitted changes or other agents' states.
3. Capture the baseline: run build, types, tests, and audit and record the result
   (this is the before measurement).

## 1. Confirmed defects first (not style)

- Build/type/test failures, crash paths, unhandled rejections.
- Error handling: overly broad `catch`, swallowed errors, missing timeouts at
  network/database/process boundaries, non-idempotent retries.
- Data integrity: non-atomic writes, missing transactions, migrations without a
  rollback path, race conditions in concurrent runs.
- State: inconsistent caches, duplicate truths, synchronization without a conflict
  path.

## 2. Security (risk-based, CodeGuard first)

- List trust boundaries (HTTP routes with `Origin`/token, MCP tools, extension
  messaging, filesystem, subprocesses, network).
- Per boundary: authentication, authorization, input validation, output encoding,
  rate/size limits, error behaviour.
- Secrets: `gitleaks`, configuration files, `.env`, logs, test fixtures.
- Dependencies: `osv-scanner`, lockfile pinning, install scripts.
- AI/agent surfaces: what is sent, what a tool can do, the agent's permissions,
  prompt-injection paths (document content → prompt).

## 3. Architecture

- Module boundaries: import direction, cycles (`import-cycles.mjs`), layer
  violations (UI → database directly), shared contracts.
- Framework/provider coupling (is a change planned and possible?).
- Single points of failure, state ownership, error domains.
- Overengineering: abstraction without a second user, configuration without
  variation, event bus for one consumer.

## 4. AI-generated code (specific patterns)

| Pattern | Check |
|---|---|
| Hallucinated API/library | Does the import exist? Is the signature correct? Version in lockfile? |
| Placeholder/pseudo-function | Is the route/button actually wired? Does a test exercise the path? |
| Unhandled edge cases | empty/large/invalid input, offline, timeout |
| `any`/`@ts-ignore`/lint-off as a solution | search + rationale present? |
| Tests without assertions / mock-only | mutation or fault injection |
| Stale documentation | check documentation claims against code |
| Redundant features/dependencies | `knip`, feature matrix |
| Broad exception handlers | `catch` without rethrow/log/classification |

## 5. Performance (measure, do not guess)

Startup, bundle size, queries per request (N+1), missing indexes, polling
intervals, unnecessary serialization, event-loop blocks (synchronous file/CPU
work in the request path). Compare before/after with the same measurement setup.

## 6. Testing governance

Does the suite cover critical paths, failure cases, boundaries, permissions, and
migrations? Flaky tests? Tests that stay green under fault injection? Coverage is
context only, never a criterion.

## 7. Maintainability and debt

Debt list with interest (change frequency × friction): `git log --since` on
files, duplication (`jscpd`), file/function size, dead exports, stale
configuration. Priority: security > defect risk > maintenance > style.

## 8. Documentation and DX

Actually run installation/start commands; check README instructions; is recovery
documented? Are environment variables complete? One command per recurring task?

## 9. Conclusion

- Findings according to `findings-schema.md`, sorted by severity.
- Fixed: only what was verified.
- Not fixed: reason, effort, risk, recommendation.
- Unverifiable: name the tool/environment.
