# Stability and reliability

The question behind every stability finding: **what happens when this fails at the
worst possible moment?** Crash, hang, corrupt data, or a lie.

## 1. Failure modes to enumerate

Use FMEA-style thinking per critical path: how it fails → what the user sees → is data
lost → is it recoverable → is it detectable afterwards.

- Process death mid-write; OS restart mid-operation.
- Network partition, DNS failure, slow-loris, TLS failure, rate limit (429), partial response.
- Disk full, read-only filesystem, permission change, file locked by another process.
- Concurrent access: two instances, two agents, dev server + watcher, sync loop.
- Time: clock skew, timezone, DST, scheduled job running twice.
- Resource exhaustion: unbounded queue, growing map, leaked handles, thread pool starvation.
- Dependency failure: upstream API returns HTML instead of JSON, schema changes.

## 2. Patterns the engine flags (with their limits)

| Rule | Signal | Caveat |
|---|---|---|
| `builtin.stability.interval-leak` | `setInterval`/`setTimeout` with no matching clear in the file | cross-file clears are missed → `suspected` |
| `builtin.stability.unbounded-loop` | `while (true)` whose block has no break/return/throw | loops bounded elsewhere are a manual call |
| `builtin.stability.fetch-no-timeout` | outbound call with no `signal`/`timeout` in the next lines | wrappers hide the real setting |
| `builtin.stability.non-atomic-write` | `writeFile` without temp+rename nearby | append-only logs are fine |
| `builtin.quality.swallowed-error` | empty `catch`, `.catch(() => {})`, bare `except` | a deliberate best-effort needs a comment |

Everything here is a **candidate**. Confirm by reading the surrounding control flow;
if you cannot, mark it `suspected` and say what would settle it.

## 3. Data integrity checklist

- Is every state write atomic (temp file in the same directory + rename) or transactional?
- Can a partial write be observed by a reader (no lock, no version field)?
- Are migrations idempotent and reversible? Is a failed migration recoverable?
- Are backups *tested* by restoring, or only produced? An untested backup is a hypothesis.
- On startup, does the app reconcile interrupted work (orphan temp files, half-applied
  changes) or does it assume a clean shutdown?
- Are deletes soft or hard, and is there any path that deletes more than intended?
- Are external side effects idempotent (retry-safe), or can a retry double-charge?

## 4. Sync and multi-writer systems

For synchronisation, conflict resolution, queues and caches specifically:

- **Conflict resolution**: last-write-wins by timestamp is a data-loss policy under
  clock skew. Check what actually happens when both sides edit the same record.
- **Duplicate execution**: can the same job run twice (two schedulers, a retry after a
  timeout that actually succeeded)? Look for an idempotency key or a lock.
- **Feedback loops**: does a watcher react to its own writes? Debounce, ignore-self,
  or a write-then-trigger cycle will be found — and it burns CPU forever.
- **Crash consistency**: is there a marker/journal, or does a crash leave a half state?
- **Interrupted writes**: is a partially written file distinguishable from a complete one?

## 5. Resilience expectations by component type

| Component | Expected minimum |
|---|---|
| Outbound HTTP | timeout, bounded retry with backoff + jitter, error surfaced |
| Queue consumer | idempotency, poison-message handling, bounded concurrency |
| Database access | transaction boundary per unit of work, connection released in `finally` |
| File write of user state | atomic replace, corruption detection on read |
| Long-running loop | cancellation token, progress persistence, graceful shutdown |
| Service endpoint | health/readiness distinction, degraded mode when a dependency is down |

## 6. Shutdown and restart

Check for `SIGINT`/`SIGTERM` handlers, in-flight request draining, flush-before-exit,
and whether a supervisor (systemd/Task Scheduler/launchd) is expected. "It restarts on
reboot" is a claim requiring evidence, not an assumption.

## 7. Proving a stability finding

A stability finding without a reproduction is a hypothesis. Preferred evidence, in order:

1. A failing test in an isolated fixture that demonstrates the failure.
2. A deterministic code path argument (this lock is never released on this exception).
3. A documented, bounded experiment in a throwaway environment.

Never reproduce a stability issue in production, on live data, or against a third party.
