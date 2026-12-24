# Performance audit

Measure, then change. An optimisation without a baseline measurement is a guess with
extra risk.

## 1. Baseline first

The engine records `NOT VERIFIED` for performance unless a command exists. Provide one:

```json
// .eha/config.json in the project
{ "commands": { "performance": "node bench/run.mjs", "build": "pnpm build" } }
```

A usable baseline is: same machine, same data set, three runs, report the median and
the spread. Record the commit and the tool versions with it. Without that, any
"faster" claim is unsupported and must not be reported as an improvement.

## 2. Where to look, in order of payoff

1. **Algorithmic**: accidental O(n²) over a collection that grows (nested `find` inside
   `map`, string concatenation in a loop, repeated `Array.includes` in a filter).
2. **I/O shape**: N+1 queries, a request per item, sequential awaits over a list where
   bounded parallelism is safe, a synchronous read on a hot path.
3. **Unbounded growth**: caches without eviction, listeners never removed, history
   arrays that only append, maps keyed by request.
4. **Startup**: work done eagerly that is only needed on first use; large module graphs;
   synchronous reads at boot.
5. **Rendering**: work in a render path, missing memoisation where profiling proves it
   matters, layout thrash, oversized bundles.
6. **Polling**: fixed-interval polling where an event or a longer interval would do;
   polling that continues while the window is hidden.
7. **Serialisation**: JSON round-trips of large structures on a hot path; base64 of
   binary blobs; deep clones per request.
8. **Database**: missing index on a filtered column, redundant index, `SELECT *` over
   wide tables, unbounded `LIMIT`-less queries, transactions held across network calls.
9. **Agent/LLM costs**: repeated identical model calls, oversized prompts, missing
   caching, retries without backoff, tool calls that re-read the same files.

## 3. Cheap, high-confidence signals without a profiler

These are worth reporting as `low`/`medium` when the code shape is unambiguous:

- `await` inside a `for` loop over an unbounded collection.
- A query or HTTP call inside a loop that could be batched.
- `readFileSync`/`execSync` in a request handler.
- `JSON.parse(JSON.stringify(x))` as a clone.
- A `setInterval` shorter than the work it performs (overlapping executions).
- A cache with no size bound.
- `SELECT` without a `WHERE` on a table that grows.

Everything else needs measurement.

## 4. Rules of engagement

- Never trade correctness, security or readability for a micro-optimisation.
- One change per measurement; otherwise you cannot attribute the effect.
- Re-measure after the change with the same harness, and report both numbers.
- Performance work on an unmeasured codebase is out of scope: create the baseline first
  (that itself is a legitimate, small deliverable).
- Language/runtime upgrades are not performance findings unless measured.

## 5. Reporting

State: metric, before, after (or "before" only), method, machine, and the risk the
change carries. If a bottleneck cannot be attributed, say so — an honest
"unmeasured, suspected hot path at file:line" is more useful than a fabricated
percentage.
