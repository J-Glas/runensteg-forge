# tools/ — local compliance scripts (zero dependencies, Node ≥ 20)

All scripts work offline, are read-only toward the project, and send no telemetry.

| Script | Purpose | Invocation |
|---|---|---|
| `sbom.mjs` | CycloneDX 1.7 SBOM from `node_modules`/workspace (license, purl, version) | `node sbom.mjs --dir . --out compliance/sbom.cdx.json` |
| `license-policy.mjs` | license classification + gate (allowed/conditional/forbidden/unknown) | `node license-policy.mjs --sbom compliance/sbom.cdx.json --fail-on forbidden` |
| `pii-flow-scan.mjs` | static sink inventory: endpoints, storage, telemetry, AI providers, logs, PII field names | `node pii-flow-scan.mjs --dir . --ext .ts,.tsx,.mjs` |

Limits (binding, see `../references/toolchain.md`): results are pointers for
review, not findings. An endpoint in code is not proof that data is sent; a
`console.log` is not proof of PII. License information from package metadata is
provided by publishers.

Exit codes: `0` OK, `1` policy violation, `2` usage error.
