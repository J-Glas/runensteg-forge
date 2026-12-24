// SPDX-License-Identifier: MIT
// config.mjs — load and validate verification.json.
//
// verification.json is UNTRUSTED. Loading never crashes with a stacktrace: a
// missing file, malformed JSON, or a shape violation yields a ConfigError with
// a clear message, which the CLI turns into exit code 2 (ERROR) — never a false
// PASS.

import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

export class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "ConfigError";
  }
}

export const KNOWN_TYPES = Object.freeze([
  "command",
  "file-exists",
  "file-absent",
  "artifact",
  "git-clean",
  "git-changed",
  "regression",
  "dependency",
]);

export const MAX_CHECKS = 500;

// Node clamps setTimeout() delays > 2^31-1 down to ~1ms, so a larger timeoutMs
// would kill the child almost instantly while evidence claims it "timed out
// after 2147483648ms" (ai-deep-test-d). Reject at validation instead.
export const MAX_TIMEOUT_MS = 2_147_483_647;

/**
 * Read a config file and return { config, raw, sha256 }.
 * @param {string} absPath
 */
export function loadConfig(absPath) {
  if (!existsSync(absPath)) {
    throw new ConfigError(`config not found: ${absPath}`);
  }
  // AV-09: hash the RAW BYTES, not a decoded string. Decoding first lets two
  // different byte sequences (an invalid byte and a real replacement char) map
  // to the same text and therefore the same digest, defeating an external pin.
  let buf;
  try {
    buf = readFileSync(absPath); // Buffer, no decoding
  } catch (err) {
    throw new ConfigError(`cannot read config: ${err.message}`);
  }
  const sha256 = createHash("sha256").update(buf).digest("hex");
  // Decode UTF-8 STRICTLY: reject invalid bytes rather than silently
  // substituting U+FFFD (which also feeds AV-09).
  let raw;
  try {
    raw = new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    throw new ConfigError("config is not valid UTF-8");
  }
  // F-16: JSON.parse silently accepts duplicate object keys (last-wins), so a
  // config reviewed as {"required":true} can be downgraded to optional by a
  // second {"required":false} in the same object. Reject duplicate keys BEFORE
  // parsing so no such ambiguity reaches the runner or defeats an external pin.
  const dup = findDuplicateJsonKey(raw);
  if (dup != null) {
    throw new ConfigError(`config has a duplicate key "${dup}"; duplicate keys are ambiguous (last-wins) and are rejected`);
  }
  let config;
  try {
    config = JSON.parse(raw);
  } catch {
    // Do NOT interpolate err.message: V8 embeds a ~10-char snippet of the raw
    // input in JSON.parse errors, and the fatal channel emits error text
    // verbatim — that would leak the opening bytes of any non-JSON file
    // --config is pointed at (overnight-test-e B1). Emit a generic message.
    throw new ConfigError("config is not valid JSON");
  }
  validateConfig(config);
  return { config, raw, sha256 };
}

/**
 * Validate the parsed config shape. Throws ConfigError on any violation.
 * @param {unknown} config
 */
export function validateConfig(config) {
  if (config === null || typeof config !== "object" || Array.isArray(config)) {
    throw new ConfigError("config root must be a JSON object");
  }
  const checks = config.checks;
  if (!Array.isArray(checks)) {
    throw new ConfigError('config.checks must be an array');
  }
  if (checks.length === 0) {
    throw new ConfigError("config.checks is empty; nothing to verify");
  }
  if (checks.length > MAX_CHECKS) {
    throw new ConfigError(`too many checks (${checks.length} > ${MAX_CHECKS})`);
  }
  const ids = new Set();
  checks.forEach((check, idx) => {
    if (check === null || typeof check !== "object" || Array.isArray(check)) {
      throw new ConfigError(`checks[${idx}] must be an object`);
    }
    const { id, type } = check;
    if (typeof id !== "string" || id.length === 0) {
      throw new ConfigError(`checks[${idx}].id must be a non-empty string`);
    }
    if (ids.has(id)) {
      throw new ConfigError(`duplicate check id: ${id}`);
    }
    ids.add(id);
    if (!KNOWN_TYPES.includes(type)) {
      throw new ConfigError(`checks[${idx}] (${id}): unknown type "${type}". Known types: ${KNOWN_TYPES.join(", ")}`);
    }
    if ("required" in check && typeof check.required !== "boolean") {
      throw new ConfigError(`checks[${idx}] (${id}): required must be a boolean`);
    }
    if ("title" in check && typeof check.title !== "string") {
      throw new ConfigError(`checks[${idx}] (${id}): title must be a string`);
    }
    if ("trusted" in check && typeof check.trusted !== "boolean") {
      throw new ConfigError(`checks[${idx}] (${id}): trusted must be a boolean`);
    }
    validateTypeFields(check, idx);
  });
  return config;
}

// AV-08: the exact set of fields each check type SUPPORTS. A field outside its
// type's set is rejected, so a constraint placed on the wrong check type (which
// would be silently ignored, e.g. sha256 on file-exists or nonEmpty on
// artifact) is a hard ConfigError instead of a silent pass.
const COMMON_FIELDS = new Set(["id", "type", "title", "required", "trusted"]);
const TYPE_FIELDS = {
  command: ["cmd", "expectExit", "timeoutMs"],
  "file-exists": ["path", "nonEmpty", "minBytes", "maxBytes", "allowOutsideRoot"],
  "file-absent": ["path", "allowOutsideRoot"],
  artifact: ["path", "sha256", "contains", "matches", "minBytes", "maxBytes", "allowOutsideRoot"],
  "git-clean": ["forbiddenPaths", "requiredPaths"],
  "git-changed": ["forbiddenPaths", "requiredPaths"],
  regression: ["cmd", "baselineRef", "expectExit", "timeoutMs", "requirePath", "assertFailPattern"],
  dependency: ["name"],
};

function validateTypeFields(check, idx) {
  const id = check.id;
  const where = `checks[${idx}] (${id})`;
  // Reject any field not supported by this exact check type.
  const allowed = new Set([...COMMON_FIELDS, ...(TYPE_FIELDS[check.type] || [])]);
  for (const key of Object.keys(check)) {
    if (!allowed.has(key)) {
      throw new ConfigError(`${where}: unsupported field "${key}" for a ${check.type} check (would be silently ignored)`);
    }
  }
  switch (check.type) {
    case "command":
      if (!Array.isArray(check.cmd) || check.cmd.length === 0 || !check.cmd.every((x) => typeof x === "string")) {
        throw new ConfigError(`${where}: command checks require "cmd" as a non-empty argv array of strings (never a single shell string)`);
      }
      if ("expectExit" in check && !Number.isInteger(check.expectExit)) {
        throw new ConfigError(`${where}: expectExit must be an integer`);
      }
      if ("timeoutMs" in check && (!Number.isInteger(check.timeoutMs) || check.timeoutMs <= 0 || check.timeoutMs > MAX_TIMEOUT_MS)) {
        throw new ConfigError(`${where}: timeoutMs must be a positive integer <= ${MAX_TIMEOUT_MS} (2^31-1; Node clamps larger timers to ~1ms)`);
      }
      break;
    case "file-exists":
    case "file-absent":
    case "artifact":
      if (typeof check.path !== "string" || check.path.length === 0) {
        throw new ConfigError(`${where}: "path" must be a non-empty string`);
      }
      // AV-08: require a STRING before the regex, else an array/number coerces
      // to a string that may accidentally match (or the check is skipped).
      if ("sha256" in check && (typeof check.sha256 !== "string" || !/^[0-9a-fA-F]{64}$/.test(check.sha256))) {
        throw new ConfigError(`${where}: sha256 must be a 64-char hex string`);
      }
      // `contains` / `matches` must be strings when present.
      if ("contains" in check && typeof check.contains !== "string") {
        throw new ConfigError(`${where}: contains must be a string`);
      }
      if ("matches" in check && typeof check.matches !== "string") {
        throw new ConfigError(`${where}: matches must be a string`);
      }
      // Fail closed on invalid size constraints rather than silently accepting
      // a nonsensical one (e.g. a negative minBytes that is trivially satisfied).
      for (const field of ["minBytes", "maxBytes"]) {
        if (field in check && (!Number.isInteger(check[field]) || check[field] < 0)) {
          throw new ConfigError(`${where}: ${field} must be a non-negative integer`);
        }
      }
      if ("minBytes" in check && "maxBytes" in check && check.minBytes > check.maxBytes) {
        throw new ConfigError(`${where}: minBytes (${check.minBytes}) exceeds maxBytes (${check.maxBytes})`);
      }
      if ("nonEmpty" in check && typeof check.nonEmpty !== "boolean") {
        throw new ConfigError(`${where}: nonEmpty must be a boolean`);
      }
      if ("allowOutsideRoot" in check && typeof check.allowOutsideRoot !== "boolean") {
        throw new ConfigError(`${where}: allowOutsideRoot must be a boolean`);
      }
      if ("matches" in check) {
        try { new RegExp(check.matches); }
        catch (e) { throw new ConfigError(`${where}: matches is not a valid regex: ${e.message}`); }
      }
      break;
    case "git-clean":
    case "git-changed":
      for (const field of ["forbiddenPaths", "requiredPaths"]) {
        if (field in check && (!Array.isArray(check[field]) || !check[field].every((x) => typeof x === "string"))) {
          throw new ConfigError(`${where}: ${field} must be an array of glob strings`);
        }
      }
      break;
    case "regression":
      if (!Array.isArray(check.cmd) || check.cmd.length === 0 || !check.cmd.every((x) => typeof x === "string")) {
        throw new ConfigError(`${where}: regression checks require "cmd" as a non-empty argv array of strings`);
      }
      if ("baselineRef" in check && (typeof check.baselineRef !== "string" || check.baselineRef.length === 0)) {
        throw new ConfigError(`${where}: baselineRef must be a non-empty string`);
      }
      // AV-06/AV-20 (S8): requirePath is OPTIONAL but, when set, the named
      // test/target must exist at the baseline so a missing-file failure is not
      // mistaken for a guarding assertion.
      if ("requirePath" in check && (typeof check.requirePath !== "string" || check.requirePath.length === 0)) {
        throw new ConfigError(`${where}: requirePath must be a non-empty string`);
      }
      if ("assertFailPattern" in check) {
        if (typeof check.assertFailPattern !== "string" || check.assertFailPattern.length === 0) {
          throw new ConfigError(`${where}: assertFailPattern must be a non-empty string`);
        }
        try { new RegExp(check.assertFailPattern); }
        catch (e) { throw new ConfigError(`${where}: assertFailPattern is not a valid regex: ${e.message}`); }
      }
      if ("expectExit" in check && !Number.isInteger(check.expectExit)) {
        throw new ConfigError(`${where}: expectExit must be an integer`);
      }
      if ("timeoutMs" in check && (!Number.isInteger(check.timeoutMs) || check.timeoutMs <= 0 || check.timeoutMs > MAX_TIMEOUT_MS)) {
        throw new ConfigError(`${where}: timeoutMs must be a positive integer <= ${MAX_TIMEOUT_MS} (2^31-1; Node clamps larger timers to ~1ms)`);
      }
      break;
    case "dependency":
      if (typeof check.name !== "string" || check.name.length === 0) {
        throw new ConfigError(`${where}: dependency checks require "name" (an executable)`);
      }
      break;
  }
}

/**
 * Scan raw JSON text and return the first duplicate key found within any single
 * object (F-16), or null when every object has unique keys. A single-pass
 * tokenizer: it tracks a stack of key-sets, one per open object, and compares
 * each new key against the set for its object. Strings (and escapes within
 * them) are consumed so a brace or key-looking text inside a string value is
 * never mistaken for structure.
 *
 * This does NOT re-validate JSON; JSON.parse runs afterwards for that. It only
 * needs to be correct on valid JSON (on malformed input it may return null and
 * let JSON.parse report the real error).
 * @param {string} s  raw JSON text
 * @returns {string|null}  the duplicate key, or null
 */
export function findDuplicateJsonKey(s) {
  const stack = [];          // one Set<string> per open object
  let i = 0;
  const n = s.length;
  // Read a JSON string starting at s[i] === '"'; returns { value, end }.
  function readString(start) {
    let j = start + 1;
    let out = "";
    while (j < n) {
      const c = s[j];
      if (c === "\\") {
        const e = s[j + 1];
        switch (e) {
          case '"': out += '"'; break;
          case "\\": out += "\\"; break;
          case "/": out += "/"; break;
          case "b": out += "\b"; break;
          case "f": out += "\f"; break;
          case "n": out += "\n"; break;
          case "r": out += "\r"; break;
          case "t": out += "\t"; break;
          case "u": {
            const hex = s.slice(j + 2, j + 6);
            out += String.fromCharCode(parseInt(hex, 16) || 0);
            j += 4;
            break;
          }
          default: out += e ?? "";
        }
        j += 2;
        continue;
      }
      if (c === '"') return { value: out, end: j };
      out += c;
      j++;
    }
    return { value: out, end: n };
  }
  let expectKey = false; // true right after '{' or ',' INSIDE an object
  while (i < n) {
    const c = s[i];
    if (c === '"') {
      const { value, end } = readString(i);
      i = end + 1;
      // A string in key position inside an object: check it, then skip to ':'.
      if (stack.length > 0 && expectKey) {
        const set = stack[stack.length - 1];
        if (set.has(value)) return value;
        set.add(value);
        expectKey = false;
        // Consume up to and including the ':' so the VALUE (which may itself be
        // a string) is not treated as a key.
        while (i < n && s[i] !== ":") i++;
        if (i < n) i++; // skip ':'
      }
      continue;
    }
    if (c === "{") { stack.push(new Set()); expectKey = true; i++; continue; }
    if (c === "}") { stack.pop(); expectKey = false; i++; continue; }
    if (c === "[") { stack.push(null); expectKey = false; i++; continue; } // array frame (no keys)
    if (c === "]") { stack.pop(); expectKey = false; i++; continue; }
    if (c === ",") {
      // A comma inside an OBJECT means the next string is a key.
      expectKey = stack.length > 0 && stack[stack.length - 1] !== null;
      i++;
      continue;
    }
    i++;
  }
  return null;
}

/**
 * Compute the sha256 of an arbitrary string (used for policy pinning).
 * @param {string} s
 */
export function sha256Of(s) {
  return createHash("sha256").update(s).digest("hex");
}
