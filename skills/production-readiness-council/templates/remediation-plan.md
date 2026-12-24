# Remediation plan — <project>

- Run: `<runId>` · worktree: `<path>` · branch: `<branch>` · base: `<base>`
- Nothing in this plan has been applied unless `applied.json` exists next to it.

## Entries

Each entry must be explicit before it can be applied:

```json
{
  "path": "relative/path/inside/the/worktree",
  "action": "create",
  "content": "file content"
}
```

```json
{
  "path": "package.json",
  "action": "replace",
  "expected": "<exact current content of the file>",
  "content": "<new content>"
}
```

Rules: `create` refuses to overwrite; `replace` refuses when `expected` does not match the current
content; paths outside the worktree, `.git/`, `node_modules/`, `.env*` and `.prc/` are refused.

## Finding → entry mapping

| Finding id | Severity | File | Intended change |
| --- | --- | --- | --- |
(fill one row per finding you intend to fix; leave the rest open and explain why)

## Deliberately not fixed

Findings the user or the Council accepted as a known risk, with the reason and the decision record.
