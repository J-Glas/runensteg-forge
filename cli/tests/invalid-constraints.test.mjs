// SPDX-License-Identifier: MIT
// invalid-constraints.test.mjs — fail closed on nonsensical constraints.
// A negative minBytes used to be accepted (trivially satisfied => PASS). Now it
// is a config ERROR. Related variations covered; positive control still passes.

import { test } from "node:test";
import assert from "node:assert/strict";
import { validateConfig, ConfigError } from "../src/config.mjs";

test("negative minBytes is rejected (fail-closed, not a trivial PASS)", () => {
  assert.throws(() => validateConfig({ checks: [{ id: "a", type: "artifact", path: "f.txt", minBytes: -5 }] }), ConfigError);
});

test("non-integer size constraint is rejected", () => {
  assert.throws(() => validateConfig({ checks: [{ id: "a", type: "artifact", path: "f", minBytes: 1.5 }] }), ConfigError);
  assert.throws(() => validateConfig({ checks: [{ id: "a", type: "artifact", path: "f", maxBytes: "10" }] }), ConfigError);
});

test("minBytes greater than maxBytes is rejected (unsatisfiable)", () => {
  assert.throws(() => validateConfig({ checks: [{ id: "a", type: "artifact", path: "f", minBytes: 100, maxBytes: 10 }] }), ConfigError);
});

test("non-boolean nonEmpty is rejected", () => {
  assert.throws(() => validateConfig({ checks: [{ id: "a", type: "file-exists", path: "f", nonEmpty: "yes" }] }), ConfigError);
});

test("valid size constraints pass validation (positive control)", () => {
  // artifact uses minBytes (not nonEmpty) for "must have content"; nonEmpty is
  // a file-exists field and is now rejected on artifact (AV-08 strict schema).
  assert.doesNotThrow(() => validateConfig({ checks: [{ id: "a", type: "artifact", path: "f", minBytes: 1, maxBytes: 100 }] }));
  assert.doesNotThrow(() => validateConfig({ checks: [{ id: "b", type: "file-exists", path: "f", nonEmpty: true }] }));
  // nonEmpty on artifact is now an unsupported-field error.
  assert.throws(() => validateConfig({ checks: [{ id: "c", type: "artifact", path: "f", nonEmpty: true }] }), ConfigError);
});
