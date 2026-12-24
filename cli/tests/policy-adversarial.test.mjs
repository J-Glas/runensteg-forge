// policy-adversarial.test.mjs
//
// Independent adversarial tests of the external acceptance policy. These were
// written by the release reviewer (not the CLI author) to try to BYPASS,
// REPLACE, or WEAKEN the policy, and to pin down the exact trust boundary.
// They assert only behavior that is actually implemented; they do not assert
// any tamper-proof guarantee the tool does not provide.

import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { loadPolicy, enforcePolicy, PolicyError } from "../src/policy.mjs";

function sha256(s) {
  return createHash("sha256").update(s).digest("hex");
}

// A tiny stand-in for loadConfig's output: { sha256, config }.
function loaded(configObj) {
  const text = JSON.stringify(configObj);
  return { sha256: sha256(text), config: configObj };
}

const baseConfig = {
  checks: [
    { id: "tests", type: "command", title: "tests", required: true, argv: ["true"] },
    { id: "readme", type: "file-exists", title: "readme", required: true, path: "README.md" },
  ],
};

test("ATTACK 1: swap the whole config → sha mismatch is a violation", () => {
  const pol = { configSha256: loaded(baseConfig).sha256 };
  const swapped = loaded({ checks: [{ id: "noop", type: "file-exists", title: "x", required: false, path: "x" }] });
  const r = enforcePolicy(pol, swapped);
  assert.equal(r.ok, false);
  assert.match(r.violations.join("\n"), /config sha256 .* does not match pinned/);
});

test("ATTACK 2: delete a required check → removal is a violation", () => {
  const pol = { requiredCheckIds: ["tests", "readme"] };
  const deleted = loaded({ checks: [baseConfig.checks[1]] }); // drop "tests"
  const r = enforcePolicy(pol, deleted);
  assert.equal(r.ok, false);
  assert.match(r.violations.join("\n"), /required check "tests" was removed/);
});

test("ATTACK 3: flip required→optional → downgrade is a violation", () => {
  const pol = { requiredCheckIds: ["tests"] };
  const downgraded = loaded({
    checks: [{ ...baseConfig.checks[0], required: false }, baseConfig.checks[1]],
  });
  const r = enforcePolicy(pol, downgraded);
  assert.equal(r.ok, false);
  assert.match(r.violations.join("\n"), /"tests" was downgraded to optional/);
});

test("ATTACK 4: keep id, gut the check body, keep sha pin → sha still catches it", () => {
  const pol = { configSha256: loaded(baseConfig).sha256, requiredCheckIds: ["tests", "readme"] };
  // same ids, same required flags, but a changed command → different bytes
  const gutted = loaded({
    checks: [
      { id: "tests", type: "command", title: "tests", required: true, argv: ["true"], expectExit: 99 },
      baseConfig.checks[1],
    ],
  });
  const r = enforcePolicy(pol, gutted);
  assert.equal(r.ok, false, "a changed check body must change the sha and fail the pin");
});

test("BOUNDARY 1: id-only policy does NOT catch a changed body (documented limit)", () => {
  // If the reviewer pins ONLY requiredCheckIds (no configSha256), an attacker
  // can keep the ids/required flags but change what the check does. This is a
  // real limitation: requiredCheckIds alone guarantees presence+required-ness,
  // NOT the check's semantics. The sha pin is what closes this. We assert the
  // limit honestly so nobody claims more than the tool gives.
  const pol = { requiredCheckIds: ["tests", "readme"] };
  const gutted = loaded({
    checks: [
      { id: "tests", type: "command", title: "tests", required: true, argv: ["true"], expectExit: 99 },
      baseConfig.checks[1],
    ],
  });
  const r = enforcePolicy(pol, gutted);
  assert.equal(r.ok, true, "id-only policy cannot see a semantic change — this is the documented boundary");
});

test("BOUNDARY 2: trustCommands is a boolean grant alongside a real pin, not inferred", () => {
  // A policy must pin at least one real constraint (AV-10); trustCommands rides
  // alongside it. A trust-only policy is now rejected as ineffective.
  const pol = loadPolicy(writePolicy({ requiredCheckIds: ["tests"], trustCommands: true }));
  assert.equal(pol.trustCommands, true);
  const pol2 = loadPolicy(writePolicy({ requiredCheckIds: ["tests"] }));
  assert.equal(pol2.trustCommands, undefined, "absence means not granted; never defaulted to true");
  // AV-10: an ineffective (pin-less) policy is refused, not silently honored.
  assert.throws(() => loadPolicy(writePolicy({ trustCommands: true })), /ineffective/);
  // AV-10: an unknown key is refused, not reported as matched.
  assert.throws(() => loadPolicy(writePolicy({ requiredChecks: ["x"] })), /unknown key/);
});

test("REPLACE 1: a malformed policy file is rejected, never silently ignored", () => {
  const dir = mkdtempSync(join(tmpdir(), "pol-"));
  const p = join(dir, "policy.json");
  writeFileSync(p, "{ not json");
  assert.throws(() => loadPolicy(p), PolicyError);
  rmSync(dir, { recursive: true, force: true });
});

test("REPLACE 2: a non-existent policy path errors (fail-closed), never passes", () => {
  assert.throws(() => loadPolicy(join(tmpdir(), "does-not-exist-" + Date.now() + ".json")), PolicyError);
});

test("REPLACE 3: a bad sha field shape is rejected at load (no weak pin accepted)", () => {
  assert.throws(() => loadPolicy(writePolicy({ configSha256: "deadbeef" })), PolicyError);
  assert.throws(() => loadPolicy(writePolicy({ requiredCheckIds: "tests" })), PolicyError);
  assert.throws(() => loadPolicy(writePolicy({ trustCommands: "yes" })), PolicyError);
});

test("POSITIVE: an untouched config matching the pin passes cleanly", () => {
  const l = loaded(baseConfig);
  const pol = { configSha256: l.sha256, requiredCheckIds: ["tests", "readme"] };
  const r = enforcePolicy(pol, l);
  assert.equal(r.ok, true);
  assert.equal(r.violations.length, 0);
});

// writePolicy() creates a temp dir per call; tests that throw mid-assert used
// to leave them behind (D-3). Track every dir and remove them all afterwards.
const polDirs = [];
after(() => {
  for (const d of polDirs) rmSync(d, { recursive: true, force: true });
});

// helper that writes a temp policy file and returns its path
function writePolicy(obj) {
  const dir = mkdtempSync(join(tmpdir(), "pol-"));
  polDirs.push(dir);
  const p = join(dir, "policy.json");
  writeFileSync(p, JSON.stringify(obj));
  return p;
}
