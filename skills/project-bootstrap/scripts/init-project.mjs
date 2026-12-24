#!/usr/bin/env node
/**
 * Global project bootstrap for the AI engineering organization operating system.
 * IDE-, harness- and model-agnostic. Node standard library only.
 *
 *   node ~/.agents/skills/project-bootstrap/scripts/init-project.mjs <target-dir> --name "My Project"
 *
 * Scaffolds a new project into the governed state:
 *   .agents/state.json          lifecycle state (starts at DISCOVERY_REQUIRED)
 *   docs/SPEC.json              product specification (DRAFT until the owner approves)
 *   .agents/requirements.json   requirements traceability matrix (seeded from the spec)
 *   .agents/tasks.json          task ledger (every task references a requirement)
 *   docs/DISCOVERY-QUESTIONNAIRE.md, the three baselines, AI-COUNCIL-METHOD.md,
 *   docs/ADR/ template + first stub, AGENTS.md entry point
 *
 * Idempotent and reversible: refuses to overwrite existing files; delete the created
 * files to undo. Bootstrapping NEVER registers the project in the lifecycle repository
 * registry and never authorizes commits — registration is an explicit owner action.
 */
import { access, cp, mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const target = args.find((arg) => !arg.startsWith("--"));
const nameIndex = args.indexOf("--name");
const name = nameIndex >= 0 ? args[nameIndex + 1] : null;

if (!target) {
  console.error('Usage: node init-project.mjs <target-dir> [--name "Project name"]');
  process.exit(2);
}

async function exists(path) {
  try { await access(path); return true; } catch { return false; }
}

const root = resolve(target);
const projectName = name || root.split(/[\\/]/).pop() || "New project";
const now = new Date().toISOString();

const conflicts = [];
for (const file of ["AGENTS.md", "docs/SPEC.json", ".agents/state.json", ".agents/requirements.json", ".agents/tasks.json"]) {
  if (await exists(join(root, file))) conflicts.push(file);
}
if (conflicts.length) {
  console.error(`Refusing to overwrite: ${conflicts.join(", ")} already exist.`);
  console.error("If this project is already bootstrapped, continue with: elc state show · elc tasks next");
  process.exit(1);
}

await mkdir(join(root, "docs", "ADR"), { recursive: true });
await mkdir(join(root, ".agents"), { recursive: true });

// Universal engineering knowledge (proven templates).
for (const file of [
  "DISCOVERY-QUESTIONNAIRE.md",
  "ENGINEERING-BASELINE.md",
  "SECURITY-PRIVACY-BASELINE.md",
  "TESTING-RELEASE-BASELINE.md",
  "AI-COUNCIL-METHOD.md",
]) {
  await cp(join(here, "..", "templates", file), join(root, "docs", file));
}
await cp(join(here, "..", "templates", "ADR-TEMPLATE.md"), join(root, "docs", "ADR", "ADR-TEMPLATE.md"));

await writeFile(join(root, "docs", "ADR", "0001-architecture.md"),
`# ADR-0001: Architecture (to be decided)

Status: PROPOSED · Date: ${now.slice(0, 10)}

Context, options, decision, consequences — see docs/ADR/ADR-TEMPLATE.md.
Significant technical decisions use the AI Council method (docs/AI-COUNCIL-METHOD.md).
`);

// Organization operating-system artifacts.
await writeFile(join(root, ".agents", "state.json"), JSON.stringify({
  project: projectName,
  state: "DISCOVERY_REQUIRED",
  history: [{ state: "DISCOVERY_REQUIRED", at: now, note: "bootstrapped" }],
  blockers: [],
  updatedAt: now,
}, null, 2));

await writeFile(join(root, "docs", "SPEC.json"), JSON.stringify({
  id: projectName,
  project: projectName,
  version: "0.1",
  status: "DRAFT",
  requirements: [],
  changes: [],
  delegatedTechnicalDecisions: [],
  openDecisions: [],
  assumptions: [],
  risks: [],
}, null, 2));

await writeFile(join(root, ".agents", "requirements.json"), JSON.stringify({
  project: projectName,
  specVersion: "0.1",
  entries: [],
}, null, 2));

await writeFile(join(root, ".agents", "tasks.json"), JSON.stringify({
  project: projectName,
  tasks: [],
}, null, 2));

await writeFile(join(root, "AGENTS.md"),
`# ${projectName}

Global governance applies: ~/.agents/lifecycle/rules/global-rules.md (rendered into this
harness) and the organization model in lifecycle/organization.json.

## Project state (read this first)

- Lifecycle state: .agents/state.json — \`elc state show\`
- Product specification: docs/SPEC.json — \`elc spec show\` (locked once APPROVED)
- Requirements traceability: .agents/requirements.json — \`elc rtm validate\`
- Task ledger: .agents/tasks.json — \`elc tasks next\` (every task references a requirement)
- Discovery questionnaire: docs/DISCOVERY-QUESTIONNAIRE.md
- Baselines: docs/ENGINEERING-BASELINE.md · docs/SECURITY-PRIVACY-BASELINE.md · docs/TESTING-RELEASE-BASELINE.md
- Decisions: docs/ADR/ (AI Council method: docs/AI-COUNCIL-METHOD.md)

## Non-negotiables

- No purchase, subscription, billing change or financial commitment — Category C, enforced
  by the pre-tool hook; fail closed on unknown financial implications.
- Implementation starts only after the specification is approved (state machine guard).
- Evidence statuses are never interchangeable: a build is not runtime, a local commit is
  not a deployment, a mock is not a live integration.
- A blocked task blocks only itself and its dependents; continue unrelated work.
- This project is not registered in the lifecycle repository registry: commits are not
  authorized until the owner registers it (an explicit owner action).
`);

console.log(`Bootstrapped ${projectName} in ${root}

Next steps:
  1. Grill-Me discovery: docs/DISCOVERY-QUESTIONNAIRE.md (skill product-discovery)
  2. Write requirements into docs/SPEC.json (stable REQ-<AREA>-<NNN> ids)
  3. Owner approves: elc spec approve --statement "…" --invoked
  4. elc state advance SPECIFICATION_APPROVED, then technical planning (AI CTO)
  5. elc rtm init · elc tasks init after the spec is approved
`);
