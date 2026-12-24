<!--
Thanks for contributing. Keep the PR focused and the evidence concrete.
Do not paste secrets, tokens, private paths, or internal hostnames.
-->

## What changed

<!-- One or two sentences. What and why. -->

## How it was verified

<!-- Paste the exact commands you ran and the real result tails. -->

```
node tools/check-repo.mjs
node --test "tools/tests/*.test.mjs"
node --test cli/tests/
```

## Checklist

- [ ] The release gate passes (`node tools/check-repo.mjs`).
- [ ] Tool and CLI tests pass; the adversarial fixtures stay green with **zero
      false PASS**.
- [ ] No new runtime dependency was added.
- [ ] No private, personal, or instance-specific data was introduced
      (hosts, accounts, paths, names, endpoints).
- [ ] Any third-party content is classified per `docs/PROVENANCE.md`
      (referenced + pinned, or vendored with license + provenance).
- [ ] Docs and `CHANGELOG.md` updated if behavior or interface changed.
