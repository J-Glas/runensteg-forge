# Export plan

Goal: a public-ready toolkit repository with no personal or operational
data, assembled from a private configuration repository. The private source
stays private and keeps everything instance-specific; this repository is
consumed by it as a pinned dependency with a private overlay for real
values.

## Phases

1. **Scaffold (done in the initial commit).** README, license, provenance
   policy, layout, third-party manifest skeleton.
2. **Provenance inventory (done 2026-12-16).** Classify all 121 source skills per
   `docs/PROVENANCE.md`. Reconcile against the source registry and lock
   file; record upstream source, pinned commit, and license for every
   imported skill.
3. **Curated first-party export (done: 14 skills + CodeGuard as third-party-modified).** Copy only `first-party` skills after a
   per-file sanitization pass (paths, domains, endpoints, internal names).
   Quality over quantity: the distinctive skills are the value, not the
   collection size.
4. **Tools export (done: skill registry, repo gates, third-party installer).** Deterministic helpers (skill registry, gates) with
   their tests, after removing instance-specific defaults. Configuration
   becomes `*.example.*` files with placeholder values.
5. **Third-party manifest (done: 69 pinned references + install script; 7 unresolvable mattpocock paths removed 2026-12-18).**
   Remaining: 27 unknown-origin skills to resolve or permanently exclude.
6. **Release gates.** Secret scan, PII denylist scan, license check, and
   registry hash verification wired as CI (workflow file prepared; adding
   it needs the GitHub App's workflows permission or a manual commit).
   Public release only after all gates pass and the owner explicitly
   approves publication.

## Explicitly never exported

- Orchestrator/runner configuration tied to specific accounts, hosts, or
  subscriptions.
- Repository inventories, identity files, budgets, quotas, notification
  endpoints or topics.
- Verification evidence, sprint records, handoffs, and internal reports,
  including the entire `docs/audit-response/` tree (finding status,
  remediation and re-audit reports, root-cause and threat-model notes,
  regression evidence, release-gate matrix). These stay in the private
  source and the private audit package; they are never tracked in this
  public publication surface.
- Historical staging commit hashes, private repository slugs, private
  workflow names, and the names of `private`-classified skills.
- Git history, issues, and pull requests from the private source.
