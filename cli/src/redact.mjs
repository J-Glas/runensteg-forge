// SPDX-License-Identifier: MIT
// redact.mjs — mask common secret shapes in any text before it leaves the tool.
//
// This runs over every captured stdout/stderr and every evidence/detail string
// that reaches a report or the JSON contract. It is defence-in-depth: the child
// env is already reduced (see exec.mjs), but command output or repo content may
// still echo a credential, so we scrub it on the way out.
//
// Devin f421bb8 F-05/F-10..F-13/F-17 hardened the value coverage: quote styles
// (none / " / '), whitespace and colon-separated values, JSON/YAML scalars,
// Authorization headers, URL userinfo, urlencoded values, one-letter and
// digit-leading and >64-char keys, and context-aware hex so sha256 EVIDENCE
// digests are preserved while opaque hex tokens are masked.

const MASK = "[REDACTED]";

// Each pattern targets a well-known credential shape. Order does not matter
// because we apply them all; overlapping matches collapse to a single mask.
//
// These prefixes are self-delimiting and unforgeable (sk-, AKIA, ghp_, …), so
// they intentionally carry NO leading word boundary: a token fused to a
// preceding word character (e.g. "xsk-…", "yAKIA…", "zghp_…") still leaks
// credential material and must be masked (ai-deep-test-d fused-prefix leak).
// The trailing \b stays so a match never ends mid-token-run.
const CREDENTIAL_PATTERNS = [
  // OpenAI-style keys: sk- followed by 20+ base62 chars (also sk-proj-, sk-ant-).
  /sk-[A-Za-z0-9_-]{20,}\b/g,
  // AWS access key id.
  /AKIA[0-9A-Z]{16}\b/g,
  // AWS temporary / other key id prefixes.
  /(?:ASIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA)[0-9A-Z]{16}\b/g,
  // GitHub tokens: ghp_, gho_, ghu_, ghs_, ghr_, github_pat_.
  /gh[pousr]_[A-Za-z0-9]{36,}\b/g,
  /github_pat_[A-Za-z0-9_]{22,}\b/g,
  // Google API key.
  /AIza[0-9A-Za-z_-]{35}\b/g,
  // Slack token.
  /xox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  // JWT (three base64url segments).
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  // PEM private key blocks.
  /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/g,
];

// HTTP Authorization headers: `Authorization: Bearer <tok>` / `Basic <b64>`.
// Keep the scheme, mask the credential (F-05).
const AUTH_HEADER_PATTERN = /\b(Authorization\s*:\s*(?:Bearer|Basic|Token|Digest)\s+)([^\s,;]+)/gi;

// URL userinfo: scheme://user:password@host — mask the password (F-05).
const URL_USERINFO_PATTERN = /\b([a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:)([^\s@/]+)(@)/gi;

// Keyword-named assignments: KEY=value / TOKEN: value / SECRET='value' etc.
// A credential keyword anywhere in the key means ALWAYS mask the value,
// regardless of value shape. The value may be:
//   * double- or single-quoted, and may then CONTAIN whitespace, OR
//   * bare (no quotes), a run of non-space, non-separator chars.
// The key may start with any identifier char (letter, digit or _) and be any
// length (F-13: one-letter, digit-leading and >64-char keyword keys).
// Capture: 1=key, 2=sep, 3=masked value region (whole quoted or bare value).
// For an UNQUOTED value we mask to the end of the line, not just the first
// token: a passphrase under a keyword key ("PASSWORD=Private Synthetic Canary
// 999") has no quotes yet every word is secret. A quoted value is masked
// exactly to its closing quote.
// The key capture is deliberately broad: nesting the credential words inside
// `[A-Za-z0-9_]*` made the regex backtrack quadratically on repeated keyword
// text. The callback below decides the exact key shape in linear time.
const KEYWORD_ASSIGNMENT_PATTERN =
  /\b([A-Za-z0-9_-]+)(\s*[:=]\s*)("[^"]*"|'[^']*'|[^\r\n]+)/gi;

// Bare assignment: any identifier KEY = VALUE whose key carries NO credential
// keyword. We decide by the VALUE shape (length/entropy) so a secret under a
// neutral key (FOO=…, K=…, 1KEY=…) is masked without over-redacting benign
// config (PATH=/usr/bin, PORT=8080, DEBUG=true). Supports:
//   * `"..."`, `'...'`, or bare values; quoted values may hold whitespace;
//   * `=` or `:` separators;
//   * one-letter / digit-leading keys, and keys longer than 64 chars (F-13).
// Capture: 1=key, 2=sep, 3=whole value region (with quotes if present).
// The bare value may be quoted (possibly containing whitespace), or unquoted.
// An unquoted value runs to the end of the line (it MAY contain spaces: an
// unquoted passphrase under a neutral key — "KEY=Private Synthetic Canary 999"
// — has spaces yet every word is secret). looksSecret() decides whether to
// mask, so capturing to EOL does not over-mask benign `PORT=8080` / prose.
const BARE_ASSIGNMENT_PATTERN =
  /(^|[\s,{(\[])([A-Za-z0-9_][A-Za-z0-9_-]*)(\s*[:=]\s*)("[^"]*"|'[^']*'|[^\r\n,;)\]}]+)/g;

// JSON / quoted-key assignment: `"key": "value"` or `"key":"value"`. The JSON
// quote between key and colon defeats the bare-assignment regex, so a secret
// value under a quoted key leaked (F-05). We decide by value shape like the
// bare pass; a credential-keyword key always masks. Capture: 1=key, 2=value.
const JSON_ASSIGNMENT_PATTERN = /"([A-Za-z0-9_][A-Za-z0-9_-]*)"(\s*:\s*)"([^"]*)"/g;

// Long hex strings (>=32) — API secrets, hashes used as tokens. Applied LAST
// and only where a hex value is NOT a known evidence digest (see redactHexAware).
// No leading word boundary for the same reason as the credential prefixes: a
// hex secret fused to a word char (e.g. "g0123abcd…") must still be masked.
const LONG_HEX_PATTERN = /[0-9a-fA-F]{32,}\b/g;

// Known credential key fragments: a key carrying one of these is masked by the
// keyword pass, so the bare-assignment pass skips it (avoids double work and a
// re-match of the already-masked value).
const KEYWORD_KEY = /TOKEN|SECRET|PASSWORD|PASSWD|PASSPHRASE|APIKEY|API[_-]?KEY|ACCESS[_-]?KEY|PRIVATE[_-]?KEY|CREDENTIAL|AUTH/i;

// Linear-time equivalent of the original credential-key shape. A match may
// start at the beginning of a hyphenated label or after any hyphen, but after
// the credential word only identifier chars may follow before the separator.
// Therefore a non-hyphenated keyword is valid in the final hyphen-delimited
// segment, while API-KEY/ACCESS-KEY/PRIVATE-KEY may span the final two.
const SIMPLE_CREDENTIAL_KEY_PARTS = [
  "TOKEN", "SECRET", "PASSWORD", "PASSWD", "PASSPHRASE",
  "APIKEY", "API_KEY", "ACCESSKEY", "ACCESS_KEY", "PRIVATEKEY", "PRIVATE_KEY",
  "CREDENTIAL", "AUTH",
];
const HYPHENATED_CREDENTIAL_KEY_PARTS = ["API-KEY", "ACCESS-KEY", "PRIVATE-KEY"];

function isCredentialAssignmentKey(key) {
  const upper = key.toUpperCase();
  const lastHyphen = upper.lastIndexOf("-");
  const finalSegment = lastHyphen === -1 ? upper : upper.slice(lastHyphen + 1);
  if (SIMPLE_CREDENTIAL_KEY_PARTS.some((part) => finalSegment.includes(part))) return true;
  if (lastHyphen === -1) return false;
  const finalTwoStart = upper.lastIndexOf("-", lastHyphen - 1) + 1;
  const finalTwoSegments = upper.slice(finalTwoStart);
  return HYPHENATED_CREDENTIAL_KEY_PARTS.some((part) => finalTwoSegments.includes(part));
}

// Values that are plainly NOT secrets, regardless of length: filesystem paths,
// URLs, booleans, plain integers/decimals, the redaction mask itself, and
// single plain words. Keeping these out avoids masking PATH, HOME, PORT, DEBUG.
const BENIGN_VALUE = /^(?:[A-Za-z]+:\/\/|\/|~\/|\.{0,2}\/|true|false|null|undefined|yes|no|on|off|none|-?\d+(?:\.\d+)?|\[REDACTED\]|[A-Za-z]+)$/i;

/** Strip one layer of matching surrounding quotes. */
function unquote(v) {
  if (v.length >= 2 && ((v[0] === '"' && v[v.length - 1] === '"') || (v[0] === "'" && v[v.length - 1] === "'"))) {
    return { value: v.slice(1, -1), quoted: true };
  }
  return { value: v, quoted: false };
}

/**
 * Shannon entropy (bits per char) of a string. A long random token scores high;
 * an English word or repeated chars scores low.
 */
function shannonEntropy(s) {
  const counts = new Map();
  for (const ch of s) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  let bits = 0;
  for (const n of counts.values()) {
    const p = n / s.length;
    bits -= p * Math.log2(p);
  }
  return bits;
}

/**
 * Whether a bare-assignment VALUE looks like a secret worth masking. Quoted
 * values are treated as more likely secret (callers quote opaque blobs), so we
 * lower the bar when a quote was present. A quoted multi-word passphrase
 * ("Private Synthetic Canary 999") is masked even though it contains spaces.
 * @param {string} value   the raw value (quotes already stripped)
 * @param {boolean} quoted whether the value was wrapped in quotes
 */
function looksSecret(value, quoted) {
  value = value.trimEnd();                            // drop trailing whitespace captured to EOL
  if (value.length < 4) return false;                // too short to carry a secret
  // A value starting with a separator means the matched "separator" was part
  // of a comparison ("exit 0 == expected 0" -> value "= expected 0"), not an
  // assignment — never mask it (ai-deep-test-d over-redaction).
  if (!quoted && /^[=:]/.test(value)) return false;
  if (!quoted && BENIGN_VALUE.test(value)) return false; // path/url/bool/number/word
  if (value.includes("/") || value.includes("\\")) return false; // a path, not a token
  // A quoted value that is a short multi-word human phrase is still masked:
  // callers quote exactly the opaque/sensitive strings.
  if (quoted && value.length >= 8) return true;      // quoted medium value (incl. spaces)
  if (value.includes(" ")) {
    // Unquoted value with spaces under a KEY= (a passphrase, a canary). Mask
    // when it is substantive (>=8 chars, >=2 words): "Private Synthetic Canary
    // 999" leaks through an id/title/output channel otherwise (F-11). A short
    // one-word-plus-number ("port 8080") stays below the bar. This errs toward
    // masking in a security tool, which is the safe direction for a value a
    // config author chose to place after `KEY=`.
    const words = value.split(/\s+/).filter(Boolean);
    return value.length >= 8 && words.length >= 2;
  }
  const mixedClasses =
    (/[a-z]/.test(value) ? 1 : 0) +
    (/[A-Z]/.test(value) ? 1 : 0) +
    (/[0-9]/.test(value) ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(value) ? 1 : 0);
  if (value.length >= 20) return true;               // long opaque blob
  if (value.length >= 12 && mixedClasses >= 2) return true;
  if (value.length >= 10 && shannonEntropy(value) >= 3.0) return true;
  return false;
}

function applyStructuralPatterns(text) {
  let out = text;
  // Authorization headers and URL userinfo first: keep scheme/prefix, mask cred.
  out = out.replace(AUTH_HEADER_PATTERN, (_m, prefix) => `${prefix}${MASK}`);
  out = out.replace(URL_USERINFO_PATTERN, (_m, pre, _pw, at) => `${pre}${MASK}${at}`);
  return out;
}

function applyAssignmentPatterns(text) {
  let out = text;
  // Keyword-named assignment: always mask the value, keep the key+separator.
  out = out.replace(KEYWORD_ASSIGNMENT_PATTERN, (m, key, sep) => {
    if (!isCredentialAssignmentKey(key)) return m;
    return `${key}${sep}${MASK}`;
  });
  // JSON / quoted-key assignment: `"key": "value"`.
  out = out.replace(JSON_ASSIGNMENT_PATTERN, (m, key, sep, value) => {
    if (KEYWORD_KEY.test(key)) return `"${key}"${sep}"${MASK}"`;
    if (!looksSecret(value, true)) return m; // quoted bar: medium-length opaque
    return `"${key}"${sep}"${MASK}"`;
  });
  // Bare assignment: decide by value shape.
  out = out.replace(BARE_ASSIGNMENT_PATTERN, (m, lead, key, sep, rawValue) => {
    if (KEYWORD_KEY.test(key)) return m; // already handled by keyword pass
    const { value, quoted } = unquote(rawValue);
    // An UNQUOTED value that contains spaces is only treated as a secret under
    // an `=` assignment (env/config style). A `:` separator is overwhelmingly
    // prose/evidence ("working tree not clean: 3 files"), so an unquoted
    // multi-word `:` value is left alone to avoid corrupting evidence strings.
    const isEqualsSep = /=/.test(sep);
    if (!quoted && value.includes(" ") && !isEqualsSep) return m;
    // A `:`-separated unquoted single token that is all-lowercase
    // filename/identifier text ("required file missing: also-missing.txt") is
    // a prose label, not a secret — keep hyphenated filenames verbatim
    // (ai-deep-test-d over-redaction).
    if (!quoted && !isEqualsSep && /^[a-z0-9][a-z0-9_.-]*$/.test(value)) return m;
    if (!looksSecret(value, quoted)) return m;
    return `${lead}${key}${sep}${MASK}`;
  });
  return out;
}

/**
 * Apply the known credential-shape patterns (sk-, AKIA, JWT, PEM, …).
 */
function applyCredentialPatterns(text) {
  let out = text;
  for (const pattern of CREDENTIAL_PATTERNS) out = out.replace(pattern, MASK);
  return out;
}

/**
 * Mask secrets inside a string. Returns the input unchanged when it holds no
 * recognised secret shape. The long-hex rule is applied here (so a bare opaque
 * hex token in command output is still masked); callers that hold a hex
 * EVIDENCE digest use redactPreservingHex instead.
 * @param {unknown} text
 * @returns {unknown} the redacted string, or the original value if not a string
 */
export function redact(text) {
  if (typeof text !== "string" || text.length === 0) return text;
  let out = text;
  out = applyStructuralPatterns(out);
  out = applyCredentialPatterns(out);
  out = applyAssignmentPatterns(out);
  out = out.replace(LONG_HEX_PATTERN, MASK);
  return out;
}

/**
 * Redact everything EXCEPT the long-hex rule — used for a value that is known
 * to be (or to carry) a legitimate hex evidence digest (artifact sha256,
 * git revision), so the digest survives while any other secret shape in the
 * same string is still masked (F-17).
 */
function redactPreservingHex(text) {
  if (typeof text !== "string" || text.length === 0) return text;
  let out = text;
  out = applyStructuralPatterns(out);
  out = applyCredentialPatterns(out);
  out = applyAssignmentPatterns(out);
  return out;
}

export { redactPreservingHex };

// Keys whose string values are VERIFIER-COMPOSED prose built only from
// already-redacted untrusted fragments. Re-redacting the composed sentence
// corrupts legitimate verifier output — "exit 0 == expected 0" became
// "exit 0 =[REDACTED]" and "required file missing: also-missing" masked the
// filename — because sentence fragments look like KEY=value assignments to
// the scrubber (ai-deep-test-d over-redaction). Emit these verbatim; the
// untrusted pieces inside them are redacted at construction.
const VERBATIM_KEYS_ANY_DEPTH = new Set(["evidence", "problem", "suggestion", "violations"]);

// Top-level machine metadata that must never be scrubbed: an ISO timestamp can
// parse as a KEY:value pair and get entropy-masked ("2026-12-19T16:[REDACTED]"),
// and the invocation error must carry the user's flag name verbatim.
const VERBATIM_KEYS_TOP = new Set(["startedAt", "error"]);

// Top-level structural fields that carry a git ref/sha. Exempt ONLY at the
// contract's top level so a crafted nested `detail.baseline` cannot smuggle a
// secret past the scrubber (AV-12 S9). The value is still scrubbed for any
// NON-hex credential shape and preserved only when it is a plausible ref/sha.
const SAFE_KEYS_TOP = new Set(["revision", "baseline"]);

// Evidence-digest fields that legitimately carry a hex sha256 / git revision
// and appear NESTED inside a check's `detail` (one level down). A long hex
// matches the generic "secret" shape, but these fields exist to BE the evidence
// and are useless if masked (F-17), so they are exempt at ANY depth. The value
// is still scrubbed for any NON-hex credential shape before it is preserved.
const SAFE_KEYS_ANY_DEPTH = new Set([
  "sha256", "expectedSha256", "startRevision", "endRevision",
]);

// A conservative git-ref / hash shape: a 7–64 char hex sha, or a ref name built
// from the characters git permits. Excludes spaces, '=', quotes and most
// punctuation, so a caller cannot smuggle a credential-shaped label through the
// exemption (AV-12 S9). A value that is not a plausible ref/hash is redacted.
const GIT_REF_SHAPE = /^(?:[0-9a-fA-F]{7,64}|[A-Za-z0-9/._@^~{}-]{1,255})$/;

/**
 * Whether a value may be preserved verbatim under a SAFE_KEY: it must be a
 * plausible git ref/sha/hash, not an arbitrary caller label.
 * @param {unknown} v
 */
function isGitRefShape(v) {
  return typeof v === "string" && v.length > 0 && GIT_REF_SHAPE.test(v) && !v.includes("..");
}

function redactSafeRef(v) {
  if (typeof v !== "string") return redactDeep(v, false);
  // Scrub NON-hex credential shapes first (a secret-shaped assignment in a
  // revision/sha field is masked even though its key carries no keyword). A
  // genuine ref/sha carries no assignment or structural-secret shape, so it
  // survives. The long-hex rule is NOT applied, so the evidence digest stays.
  const scrubbed = redactPreservingHex(v);
  if (scrubbed !== v) return scrubbed;          // it WAS a credential, masked
  if (isGitRefShape(v)) return v;               // genuine ref/sha/hash preserved
  return redact(v);                             // otherwise fully redact (incl. hex)
}

/**
 * Deep-redact a JSON-serialisable value (walks objects and arrays).
 *
 * The SAFE_KEYS exemption applies ONLY at the top level of each object so a
 * crafted nested field cannot smuggle a secret past the scrubber — EXCEPT the
 * evidence-digest keys (sha256/expectedSha256/startRevision/endRevision), which
 * appear in a check's `detail` (one level down) and are matched by key name
 * wherever they occur so a real digest is never over-masked (F-17).
 *
 * @param {unknown} value
 * @param {boolean} [top=true]  whether this is the contract's top-level object
 * @returns {unknown}
 */
export function redactDeep(value, top = true) {
  if (typeof value === "string") return redact(value);
  if (Array.isArray(value)) return value.map((v) => redactDeep(v, false));
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (VERBATIM_KEYS_ANY_DEPTH.has(k) || (top && VERBATIM_KEYS_TOP.has(k))) {
        out[k] = v;
        continue;
      }
      const exempt = SAFE_KEYS_ANY_DEPTH.has(k) || (top && SAFE_KEYS_TOP.has(k));
      out[k] = exempt ? redactSafeRef(v) : redactDeep(v, false);
    }
    return out;
  }
  return value;
}

export const _MASK = MASK;
