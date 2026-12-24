// Deterministic, dependency-free analyzers. These are the guaranteed floor:
// they run even when no external scanner is installed. Every finding points at
// a file+line, so nothing here is speculation.
import { join, extname } from 'node:path';
import { readTextFile, walk, sha, clip, redact } from './util.mjs';
import { codeMask, isNotCode } from './lexer.mjs';

export const JS_EXT = new Set(['.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx', '.vue', '.svelte']);
export const PY_EXT = new Set(['.py']);
const CODE_EXT = new Set([...JS_EXT, ...PY_EXT, '.rs', '.go', '.java', '.kt', '.cs', '.rb', '.php', '.sh', '.ps1']);

export const DEFAULT_IGNORE = [
  'node_modules', '.git', 'dist', 'build', 'out', 'coverage', '.next', '.nuxt',
  'target', 'vendor', '.venv', 'venv', '__pycache__', '.pytest_cache', '.turbo',
  '.agents', '.cache', 'tmp', 'obj', '.gradle', '.idea', 'audits', 'audit',
];

/** Secret rules: value must look real, not a placeholder. */
const SECRET_RULES = [
  { id: 'builtin.secret.aws-access-key', re: /\bAKIA[0-9A-Z]{16}\b/g, sev: 'critical', cwe: 'CWE-798', fw: 'OWASP ASVS V6.4.1', title: 'Hardcoded AWS access key' },
  { id: 'builtin.secret.openai-key', re: /\bsk-[A-Za-z0-9]{32,}\b/g, sev: 'critical', cwe: 'CWE-798', fw: 'OWASP ASVS V6.4.1', title: 'Hardcoded API key with provider prefix' },
  { id: 'builtin.secret.github-token', re: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/g, sev: 'critical', cwe: 'CWE-798', fw: 'OWASP ASVS V6.4.1', title: 'Hardcoded GitHub token' },
  { id: 'builtin.secret.private-key-block', re: /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/g, sev: 'critical', cwe: 'CWE-798', fw: 'OWASP ASVS V6.4.1', title: 'Private key material in the repository' },
  { id: 'builtin.secret.google-api-key', re: /\bAIza[0-9A-Za-z_-]{35}\b/g, sev: 'high', cwe: 'CWE-798', fw: 'OWASP ASVS V6.4.1', title: 'Hardcoded Google API key' },
  { id: 'builtin.secret.slack-token', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, sev: 'high', cwe: 'CWE-798', fw: 'OWASP ASVS V6.4.1', title: 'Hardcoded Slack token' },
  {
    id: 'builtin.secret.hardcoded-assignment',
    re: /\b(?:password|passwd|pwd|secret|api[_-]?key|apikey|auth[_-]?token|access[_-]?token)\b\s*[:=]\s*['"]([^'"\s]{12,})['"]/gi,
    sev: 'high', cwe: 'CWE-798', fw: 'OWASP ASVS V6.4.1',
    title: 'Credential-like literal assigned in code',
  },
];

const PLACEHOLDER = /^(?:x{3,}|\*{3,}|\.{3,}|<[^>]*>|\$\{[^}]*\}|%[A-Z_]+%|\{\{.*\}\}|changeme|change[-_]me|example|dummy|fake|placeholder|your[-_]?|test[-_]?|redacted|null|undefined|true|false|none|0|1)$/i;

/** SAST-lite patterns with high signal-to-noise. */
const SAST = [
  { id: 'builtin.sast.eval', re: /(?:^|[^$.\w])eval\s*\(/g, langs: JS_EXT, sev: 'high', cwe: 'CWE-95', fw: 'OWASP ASVS V5.2.4', title: 'Dynamic code evaluation', fix: 'Replace eval() with explicit parsing/dispatch.' },
  { id: 'builtin.sast.function-constructor', re: /\bnew\s+Function\s*\(/g, langs: JS_EXT, sev: 'high', cwe: 'CWE-95', fw: 'OWASP ASVS V5.2.4', title: 'Dynamic code construction', fix: 'Avoid new Function(); use static dispatch tables.' },
  { id: 'builtin.sast.shell-exec', re: /\b(exec|execSync|spawnSync)\s*\(\s*[`'"][^`'"]*[`'"]?\s*\+|shell\s*:\s*true/g, langs: JS_EXT, sev: 'high', cwe: 'CWE-78', fw: 'OWASP ASVS V5.3.8', title: 'Shell command construction from variables', fix: 'Use execFile/spawn with argument arrays and shell:false.' },
  // A command assembled with a template interpolation is the same defect as string
  // concatenation, and it was invisible to the rule above because there is no "+" operator.
  { id: 'builtin.sast.shell-exec-template', re: /\b(?:exec|execSync|spawnSync|execFileSync)\s*\(\s*`[^`]*\$\{/g, langs: JS_EXT, sev: 'high', cwe: 'CWE-78', fw: 'OWASP ASVS V5.3.8', title: 'Shell command built from a template interpolation', notContext: /\b(?:db|database|conn|connection|pool|sqlite|client|tx|transaction|stmt|store|runtime)\s*\.\s*(?:exec|execSync)|\b(?:exec|execSync)\s*\(\s*`\s*(?:SELECT|INSERT|UPDATE|DELETE|ALTER|CREATE|DROP|PRAGMA|VACUUM|WITH)\b/i, fix: 'Use execFile/spawn with an argument array and shell:false.' },
  { id: 'builtin.sast.py-subprocess-shell', re: /subprocess\.\w+\([^)]*shell\s*=\s*True/g, langs: PY_EXT, sev: 'high', cwe: 'CWE-78', fw: 'OWASP ASVS V5.3.8', title: 'subprocess with shell=True', fix: 'Pass an argument list and keep shell=False.' },
  { id: 'builtin.sast.py-eval-exec', re: /\b(?:eval|exec)\s*\(/g, langs: PY_EXT, sev: 'high', cwe: 'CWE-95', fw: 'OWASP ASVS V5.2.4', title: 'Dynamic code evaluation', fix: 'Use ast.literal_eval or explicit parsers.' },
  { id: 'builtin.sast.py-pickle', re: /\bpickle\.loads?\s*\(/g, langs: PY_EXT, sev: 'high', cwe: 'CWE-502', fw: 'OWASP ASVS V5.5.1', title: 'Unsafe deserialization (pickle)', fix: 'Use JSON or another data-only format.' },
  { id: 'builtin.sast.py-yaml-load', re: /\byaml\.load\s*\((?![^)]*SafeLoader)/g, langs: PY_EXT, sev: 'medium', cwe: 'CWE-502', fw: 'OWASP ASVS V5.5.1', title: 'yaml.load without SafeLoader', fix: 'Use yaml.safe_load().' },
  { id: 'builtin.sast.py-verify-false', re: /verify\s*=\s*False/g, langs: PY_EXT, sev: 'high', cwe: 'CWE-295', fw: 'OWASP ASVS V9.2.1', title: 'TLS verification disabled', fix: 'Never disable certificate verification.' },
  { id: 'builtin.sast.tls-reject-unauthorized', re: /rejectUnauthorized\s*:\s*false/g, sev: 'high', cwe: 'CWE-295', fw: 'OWASP ASVS V9.2.1', title: 'TLS verification disabled', fix: 'Remove rejectUnauthorized:false.' },
  { id: 'builtin.sast.innerhtml', re: /\.(?:innerHTML|outerHTML)\s*=(?!=)/g, langs: JS_EXT, sev: 'medium', cwe: 'CWE-79', fw: 'OWASP ASVS V1.3.1', title: 'DOM XSS sink', sink: true, fix: 'Use textContent or a sanitizing template layer.' },
  { id: 'builtin.sast.dangerously-set-html', re: /dangerouslySetInnerHTML/g, langs: JS_EXT, sev: 'medium', cwe: 'CWE-79', fw: 'OWASP ASVS V1.3.1', title: 'Unsanitized HTML injection point', fix: 'Sanitize with a vetted library or avoid raw HTML.' },
  { id: 'builtin.sast.sql-concat', re: /(?:execute|query|raw)\s*\(\s*[`'"][^`'"]*\$\{|(?:execute|query|raw)\s*\(\s*[^)]*\+\s*(?:req|request|input|user|params)/g, sev: 'high', cwe: 'CWE-89', fw: 'OWASP ASVS V5.3.4', title: 'SQL built by string interpolation', fix: 'Use parameterized queries.' },
  { id: 'builtin.sast.py-sql-fstring', re: /(?:execute|cursor\.execute)\s*\(\s*f['"]/g, langs: PY_EXT, sev: 'high', cwe: 'CWE-89', fw: 'OWASP ASVS V5.3.4', title: 'SQL built by f-string', fix: 'Use parameterized queries.' },
  { id: 'builtin.sast.path-join-user-input', re: /(?:readFile|writeFile|createReadStream|join)\s*\(\s*[^)]*\b(?:req\.|request\.|params|query|body)\b/g, langs: JS_EXT, sev: 'medium', cwe: 'CWE-22', fw: 'OWASP ASVS V5.3.2', title: 'Path built from request data', fix: 'Resolve and assert the path stays inside a fixed root.' },
  { id: 'builtin.sast.weak-hash', re: /\b(?:createHash\s*\(\s*['"](?:md5|sha1)['"]|md5\s*\()/gi, sev: 'medium', cwe: 'CWE-327', fw: 'OWASP ASVS V6.2.1', title: 'Weak hash algorithm', fix: 'Use SHA-256 or better; for passwords use argon2/scrypt/bcrypt.' },
  { id: 'builtin.sast.insecure-random', re: /Math\.random\s*\(\s*\)/g, langs: JS_EXT, sev: 'low', cwe: 'CWE-338', fw: 'OWASP ASVS V6.3.1', title: 'Non-cryptographic RNG in use', fix: 'Use crypto.randomUUID/randomBytes for anything security-relevant.', context: /token|secret|password|nonce|session|reset|otp|api[_-]?key|salt|csrf|iv\b/i },
  { id: 'builtin.sast.py-random-security', re: /random\.(?:random|randint|choice)\s*\(/g, langs: PY_EXT, sev: 'low', cwe: 'CWE-338', fw: 'OWASP ASVS V6.3.1', title: 'Non-cryptographic RNG in use', fix: 'Use secrets module.', context: /token|secret|password|nonce|session|reset|otp|api[_-]?key|salt|csrf|iv\b/i },
  { id: 'builtin.sast.child-process-import', re: /require\(\s*['"]child_process['"]\s*\)|from\s+['"]node:child_process['"]/g, langs: JS_EXT, sev: 'info', cwe: 'CWE-78', fw: 'OWASP ASVS V5.3.8', title: 'Process execution surface present', fix: 'Confirm every call uses a fixed command and an argument array.' },
];

const QUALITY = [
  { id: 'builtin.quality.phantom-dependency', sev: 'high', cat: 'quality', fw: 'Supply chain / hallucinated dependency', title: 'Import of a package that is not a declared dependency', fix: 'Declare the dependency with a pinned version, or remove the import.' },
  { id: 'builtin.quality.placeholder-implementation', sev: 'high', cat: 'quality', fw: 'AI-generated code risk', title: 'Placeholder or unimplemented code path', fix: 'Implement the behaviour or remove the code path; never ship a stub that reports success.' },
  { id: 'builtin.quality.swallowed-error', sev: 'medium', cat: 'stability', fw: 'ISO/IEC 25010 reliability / CWE-390', title: 'Error swallowed without handling', fix: 'Handle, log with context, or rethrow. Never silently continue.' },
  { id: 'builtin.quality.duplicate-implementation', sev: 'medium', cat: 'quality', fw: 'DRY / ISO/IEC 25010 maintainability', title: 'Near-identical function body in several places', fix: 'Extract one implementation and reuse it.' },
  { id: 'builtin.quality.high-complexity', sev: 'medium', cat: 'quality', fw: 'ISO/IEC 25010 analysability', title: 'High cyclomatic complexity', fix: 'Split the function along its decision points.' },
  { id: 'builtin.quality.long-function', sev: 'low', cat: 'quality', fw: 'ISO/IEC 25010 maintainability', title: 'Oversized function', fix: 'Extract cohesive steps.' },
  { id: 'builtin.quality.deep-nesting', sev: 'low', cat: 'quality', fw: 'Cognitive complexity', title: 'Deep nesting', fix: 'Use early returns / guard clauses.' },
  { id: 'builtin.quality.todo-debt', sev: 'info', cat: 'quality', fw: 'Technical debt', title: 'Unresolved debt marker', fix: 'Resolve or link the marker to a tracked issue.' },
  { id: 'builtin.quality.ts-any', sev: 'low', cat: 'quality', fw: 'Type safety', title: 'Type safety bypassed with any', fix: 'Use a precise type or a validated unknown.' },
  { id: 'builtin.quality.debug-output', sev: 'info', cat: 'quality', fw: 'Observability hygiene', title: 'Debug output in source', fix: 'Use the structured logger, or remove.' },
];

const STABILITY = [
  { id: 'builtin.stability.interval-leak', sev: 'medium', fw: 'SRE: resource lifecycle', title: 'Interval/timeout without a matching clear', fix: 'Store the handle and clear it on shutdown/dispose.' },
  { id: 'builtin.stability.unbounded-loop', sev: 'medium', fw: 'SRE: resource exhaustion', title: 'Loop with no bounded exit', fix: 'Bound the iterations and the wall-clock time.' },
  { id: 'builtin.stability.fetch-no-timeout', sev: 'medium', fw: 'SRE: timeout/cancellation', title: 'Network call without a timeout', fix: 'Pass an AbortSignal with a timeout to every outbound call.' },
  { id: 'builtin.stability.non-atomic-write', sev: 'medium', fw: 'SRE: crash consistency', title: 'Config/state written in place', fix: 'Write to a temp file in the same directory, then rename.' },
  { id: 'builtin.stability.non-idempotent-migration', sev: 'low', fw: 'SRE: migration safety', title: 'Migration without an idempotency guard', fix: 'Guard with IF NOT EXISTS / a version check.' },
];

const TESTING = [
  { id: 'builtin.testing.focused-test', sev: 'high', fw: 'Testing: CI false green', title: 'Focused test committed (.only / -k only)', fix: 'Remove the focus marker; the suite must run everything.' },
  { id: 'builtin.testing.no-assertion', sev: 'medium', fw: 'Testing: weak assertions', title: 'Test without any assertion', fix: 'Assert observable behaviour, not just absence of a throw.' },
  { id: 'builtin.testing.trivial-assertion', sev: 'medium', fw: 'Testing: tautological assertion', title: 'Assertion that cannot fail meaningfully', fix: 'Assert real behaviour.' },
  { id: 'builtin.testing.skipped', sev: 'low', fw: 'Testing: coverage gap', title: 'Skipped test', fix: 'Fix and re-enable, or delete with a reason.' },
  { id: 'builtin.testing.no-tests', sev: 'medium', fw: 'Testing pyramid', title: 'Source code without any test', fix: 'Add tests for the risk-bearing paths.' },
];

const isTestPath = (p) => /(^|\/)(tests?|__tests__|spec)\//i.test(p) || /\.(test|spec)\.[a-z]+$/i.test(p) || /(^|\/)test_[^/]+\.py$/.test(p);
/**
 * Only a file the runner collects as a test can be "missing an assertion": a helper, a
 * fixture, a setup module or an e2e script with its own `record()` harness asserts nothing
 * this rule can grep for, and reporting those as confirmed medium findings is noise.
 */
const isExecutableTest = (p) => /\.(test|spec)\.[a-z]+$/i.test(p) || /(^|\/)__tests__\//i.test(p) || /(^|\/)test_[^/]+\.py$/.test(p);
const isConfigish = (p) => /\.(json|ya?ml|toml|lock|md|txt|svg|html?)$/i.test(p) && !/\.(json5)$/i.test(p);

function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

function lineText(text, index) {
  const start = text.lastIndexOf('\n', index - 1) + 1;
  const end = text.indexOf('\n', index);
  return text.slice(start, end === -1 ? text.length : end);
}

/** Extract function-ish blocks with an approximate span. */
export function extractFunctions(text, ext) {
  const out = [];
  if (JS_EXT.has(ext)) {
    const re = /(?:^|\n)\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(|(?:^|\n)\s*(?:export\s+)?(?:const|let)\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>|(?:^|\n)\s{2,}(?:async\s+)?([A-Za-z0-9_$]+)\s*\([^)]*\)\s*\{/g;
    let m;
    while ((m = re.exec(text))) {
      const name = m[1] || m[2] || m[3];
      if (!name || ['if', 'for', 'while', 'switch', 'catch', 'return', 'function'].includes(name)) continue;
      const start = m.index;
      const brace = text.indexOf('{', start + m[0].length - 1);
      if (brace === -1) continue;
      let depth = 0; let end = brace;
      for (; end < text.length; end++) {
        const c = text[end];
        if (c === '{') depth++;
        else if (c === '}') { depth--; if (depth === 0) { end++; break; } }
      }
      out.push({ name, start, end, body: text.slice(brace, end) });
    }
  } else if (ext === '.py') {
    const re = /^(?:[ \t]*)def\s+([A-Za-z0-9_]+)\s*\(/gm;
    let m;
    while ((m = re.exec(text))) {
      const start = m.index;
      const indent = /^[ \t]*/.exec(m[0])[0].length;
      let i = text.indexOf('\n', start) + 1;
      let end = text.length;
      while (i < text.length) {
        const nl = text.indexOf('\n', i);
        const line = text.slice(i, nl === -1 ? text.length : nl);
        if (line.trim() && /^[ \t]*/.exec(line)[0].length <= indent && !line.trim().startsWith('#')) { end = i; break; }
        if (nl === -1) { end = text.length; break; }
        i = nl + 1;
      }
      out.push({ name: m[1], start, end, body: text.slice(start, end) });
    }
  }
  return out;
}

/** Body of the first brace-matched block at/after `from` (bounded). */
export function braceBlock(text, from) {
  const open = text.indexOf('{', from);
  if (open === -1) return '';
  let depth = 0;
  for (let i = open; i < text.length && i - open < 20000; i++) {
    const c = text[i];
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return text.slice(open, i + 1); }
  }
  return text.slice(open, Math.min(text.length, open + 2000));
}

const complexity = (body) => {
  const m = body.match(/\b(if|else\s+if|for|while|case|catch|except|elif|when|&&|\|\||\?\?|\?(?=[^.?])|and\b|or\b)/g);
  return 1 + (m ? m.length : 0);
};

/**
 * A reviewed suppression is honoured only when it carries a written justification on the
 * line itself or one of the two lines above it: `nosemgrep` / `audit-ignore` plus at least
 * 20 characters of prose. A bare marker is treated as no suppression at all, so silencing
 * a rule still requires an argument. The finding is kept as `info` either way — nothing
 * disappears silently.
 */
export function justifiedSuppression(text, index) {
  const lineNo = text.slice(0, index).split('\n').length - 1;
  const window = text.split(/\r?\n/).slice(Math.max(0, lineNo - 3), lineNo + 1);
  if (!window.some((l) => /nosemgrep|audit-ignore/i.test(l))) return false;
  const COMMENT = /^\s*(?:\/\*+|\/\/+|#+|\*+|--+)/;
  const prose = window
    .filter((l) => COMMENT.test(l))
    .map((l) => l.replace(/(?:nosemgrep|audit-ignore)/i, ' '))
    .join(' ')
    .replace(/[^A-Za-z]+/g, ' ')
    .trim();
  return prose.length >= 20;
}

/**
 * Is `index` inside a string literal, a comment or a regex literal?
 *
 * The lexer decides; see scripts/lib/lexer.mjs for why a per-line quote counter was wrong:
 * an apostrophe in a block comment or a quote in a regex literal used to hide a real sink.
 * A rule that greps for a dangerous token also matches it inside a human-readable message
 * ("forbidden eval() found in ..."), which is documentation, not a sink.
 */
export function isInStringLiteral(text, index, mask = null) {
  const m = mask ?? codeMask(text);
  return isNotCode(m, index);
}

/**
 * The text of a call's argument list, from the opening paren at `index` to its match.
 * Bounded so a malformed file cannot make the analyzer scan to the end of the document.
 */
export function callArguments(text, index) {
  const open = text.indexOf('(', index);
  if (open < 0) return '';
  let depth = 0;
  for (let i = open; i < text.length && i < open + 4000; i += 1) {
    const ch = text[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) return text.slice(open, i + 1);
    }
  }
  return text.slice(open, Math.min(text.length, open + 4000));
}

export function analyzeFile(rel, text, ctx) {
  const findings = [];
  const ext = extname(rel);
  const push = (rule, sev, index, extra = {}) => {
    const ruleId = typeof rule === 'string' ? rule : rule.id;
    const line = lineOf(text, index);
    const raw = clip(lineText(text, index).trim(), 300);
    findings.push({
      rule: ruleId,
      severity: extra.severity ?? rule.sev ?? sev ?? 'medium',
      category: extra.category ?? rule.cat ?? 'security',
      file: rel,
      line,
      title: extra.title ?? rule.title ?? ruleId,
      framework: extra.framework ?? rule.fw ?? '',
      cwe: rule.cwe ?? null,
      evidence: redact(raw),
      remediation: extra.remediation ?? rule.fix ?? '',
      confidence: extra.confidence ?? 'confirmed',
      source: 'builtin',
      key: extra.key,
    });
  };

  // One lexer pass per file: every rule asks the same mask instead of counting quotes itself.
  const mask = codeMask(text);

  // 1. Secrets (every file that is text, including config and docs)
  let m;
  for (const rule of SECRET_RULES) {
    rule.re.lastIndex = 0;
    while ((m = rule.re.exec(text))) {
      const value = m[1] ?? m[0];
      if (PLACEHOLDER.test(String(value).trim()) || /«redacted/.test(value)) continue;
      if (/^(?:process\.env|os\.environ|env\[)/.test(value)) continue;
      // Credential-shaped literals in tests are test doubles far more often than live
      // secrets: keep them visible, but never as a blocking *confirmed* finding.
      const inTest = isTestPath(rel);
      push(rule, 'high', m.index, {
        category: 'security',
        confidence: inTest && rule.id === 'builtin.secret.hardcoded-assignment' ? 'suspected' : 'confirmed',
        severity: inTest && rule.id === 'builtin.secret.hardcoded-assignment' ? 'medium' : undefined,
      });
      if (rule.re.lastIndex === m.index) rule.re.lastIndex++;
    }
  }
  if (!CODE_EXT.has(ext)) return findings;

  // 2. SAST-lite
  for (const rule of SAST) {
    if (rule.langs && !rule.langs.has(ext)) continue;
    rule.re.lastIndex = 0;
    while ((m = rule.re.exec(text))) {
      if (rule.context && !rule.context.test(lineText(text, m.index))) continue;
      // A rule can also exclude a domain it does not own: `db.exec(` is SQL, not a shell.
      if (rule.notContext && rule.notContext.test(lineText(text, m.index))) continue;
      // ignore obvious comments for the low-signal rules
      const lt = lineText(text, m.index).trimStart();
      if (/^(\/\/|#|\*|--)/.test(lt) && rule.sev !== 'critical') continue;
      // a mention inside a message or string is documentation, not a sink
      if (isInStringLiteral(text, m.index, mask)) continue;
      if (justifiedSuppression(text, m.index)) {
        push(rule, 'info', m.index, { category: 'security', severity: 'info', confidence: 'confirmed',
          title: `${rule.title} — reviewed suppression with a written justification` });
        if (rule.re.lastIndex === m.index) rule.re.lastIndex++;
        continue;
      }
      // An HTML sink whose value is passed through a sanitizer on the same statement is a
      // guarded sink: keep it visible, but never as a confirmed XSS finding.
      const line = lineText(text, m.index);
      const SANITIZED = /(sanitiz|dompurify|purify|escapeHtml|escapeHTML|encodeURIComponent|xss\b|textContent)/i;
      if (/dangerously-set-html|innerhtml/.test(rule.id) && SANITIZED.test(line)) {
        push(rule, 'low', m.index, { category: 'security', confidence: 'suspected', severity: 'low',
          title: `${rule.title} — value passes a sanitizer on the same line` });
        if (rule.re.lastIndex === m.index) rule.re.lastIndex++;
        continue;
      }
      push(rule, rule.sev, m.index, { category: 'security' });
      if (rule.re.lastIndex === m.index) rule.re.lastIndex++;
    }
  }

  // 3. Quality / stability / testing patterns via line scan
  const lines = text.split(/\r?\n/);
  const lineStart = new Array(lines.length);
  { let off = 0; for (let i = 0; i < lines.length; i++) { lineStart[i] = off; off += lines[i].length + 1; } }
  const isTest = isTestPath(rel);
  for (let i = 0; i < lines.length; i++) {
    const lt = lines[i];
    const idx = lineStart[i]; // offset for line number mapping
    const at = (re) => { const mm = re.exec(lt); return mm ? idx + mm.index : -1; };

    // swallowed errors
    let p = at(/\bcatch\s*(?:\([^)]*\))?\s*\{\s*\}\s*;?\s*$/);
    if (p < 0) p = at(/\bcatch\s*(?:\([^)]*\))?\s*\{\s*(?:\/\/[^\n]*|)\s*\}\s*$/);
    if (p < 0) p = at(/\.catch\s*\(\s*\(\s*\)\s*=>\s*\{\s*\}\s*\)/);
    if (p < 0 && ext === '.py') p = at(/except[^:]*:\s*pass\s*$/);
    if (p < 0) p = at(/except[^:]*:\s*(?:#.*)?$/);
    if (p >= 0) push(QUALITY[2], 'medium', p, { category: 'stability' });

    // placeholder implementations
    p = at(/\b(?:TODO|FIXME|XXX|HACK)\b[: ]/);
    if (p >= 0) push(QUALITY[7], 'info', p, { category: 'quality' });
    p = at(/\b(?:not implemented|NotImplementedError|unimplemented!|TODO: implement)\b/i);
    if (p >= 0) push(QUALITY[1], 'high', p, { category: 'quality', confidence: 'suspected' });
    p = at(/throw new Error\(\s*['"](?:not implemented|TODO)['"]/i);
    if (p >= 0) push(QUALITY[1], 'high', p, { category: 'quality' });

    // debug output outside tests
    if (!isTest) {
      p = at(/^\s*console\.(log|debug)\s*\(/);
      if (p >= 0) push(QUALITY[9], 'info', p, { category: 'quality' });
    }

    // TypeScript any
    if (ext === '.ts' || ext === '.tsx') {
      p = at(/\bas\s+any\b|:\s*any\b/);
      if (p >= 0) push(QUALITY[8], 'low', p, { category: 'quality' });
    }

    // stability: interval without clear
    p = at(/\b(setInterval|setTimeout)\s*\(/);
    if (p >= 0) {
      const tail = lines.slice(i, Math.min(lines.length, i + 40)).join('\n');
      if (/setInterval/.test(lt) && !/clearInterval/.test(tail) && !/clearInterval/.test(text)) {
        push(STABILITY[0], 'medium', p, { category: 'stability', confidence: 'suspected' });
      }
    }
    p = at(/\bwhile\s*\(\s*(?:true|1)\s*\)/);
    if (p >= 0) {
      const block = braceBlock(text, p);
      if (!/\b(break|return|throw)\b/.test(block)) push(STABILITY[1], 'medium', p, { category: 'stability', confidence: 'suspected' });
    }
    // fetch without timeout/abort
    // The proof that a call is guarded sits in its own argument list, which can be long:
    // a fixed line window missed `signal: combinedSignal` nine lines below the call and
    // reported a timeout-guarded fetch as unprotected.
    p = at(/\b(?:fetch|axios\.(?:get|post|put|delete|patch)|https?\.(?:get|request))\s*\(/);
    if (p >= 0) {
      const call = callArguments(text, p);
      if (!/signal|timeout|AbortController|abort/i.test(call)) {
        // In a test or an e2e script a missing timeout surfaces as a CI timeout against the
        // test server, not as a stuck user. Keep it visible, but at low severity, so it does
        // not drown the production cases in the medium list.
        const testCall = isTestPath(rel);
        push(STABILITY[2], testCall ? 'low' : 'medium', p, {
          category: 'stability',
          confidence: 'suspected',
          ...(testCall ? { title: `${STABILITY[2].title} — in test code`, severity: 'low' } : {}),
        });
      }
    }
    // non-atomic state write
    p = at(/\bwriteFileSync?\s*\(/);
    if (p >= 0 && !/\.tmp|temp|atomic|rename/i.test(lt)) {
      const window = lines.slice(Math.max(0, i - 6), Math.min(lines.length, i + 6)).join('\n');
      if (!/rename|\.tmp|temp-/.test(window)) push(STABILITY[3], 'medium', p, { category: 'stability', confidence: 'suspected', severity: 'low' });
    }

    // testing smells
    if (isTest) {
      // `.only(` / `.focus(` are runner focus markers; an element's `.focus()` is not.
      const focusAt = at(/\.(?:only|focus)\s*\(/);
      if (focusAt >= 0 && /\b(?:it|test|describe|context|suite|specify)\s*(?:\([^)]*\))?\s*$/.test(text.slice(Math.max(0, focusAt - 80), focusAt))) {
        push(TESTING[0], 'high', focusAt, { category: 'testing' });
      }
      p = at(/\b(?:it|test|describe)\.(?:skip|todo)\s*\(/);
      if (p >= 0) push(TESTING[3], 'low', p, { category: 'testing' });
      p = at(/\bexpect\s*\(\s*(?:true|1)\s*\)\s*\.\s*toBe(?:Truthy)?\s*\(\s*(?:true|1)?\s*\)|assert\s+True\b|assertTrue\s*\(\s*True\s*\)|expect\(1\)\.toBe\(1\)/);
      if (p >= 0) push(TESTING[2], 'medium', p, { category: 'testing' });
    }
  }

  // 4. undeclared imports (hallucinated dependency detection)
  if (ctx?.declaredDeps && (JS_EXT.has(ext) || ext === '.py')) {
    const builtin = new Set(['fs', 'path', 'os', 'crypto', 'http', 'https', 'url', 'util', 'stream', 'events',
      'child_process', 'zlib', 'net', 'tls', 'dns', 'assert', 'buffer', 'string_decoder', 'querystring',
      'readline', 'timers', 'worker_threads', 'perf_hooks', 'v8', 'vm', 'tty', 'process', 'module',
      'sys', 'json', 're', 'math', 'time', 'datetime', 'subprocess', 'typing', 'collections', 'itertools',
      'functools', 'logging', 'unittest', 'io', 'shutil', 'glob', 'tempfile', 'uuid', 'hashlib', 'secrets',
      'argparse', 'dataclasses', 'enum', 'abc', 'asyncio', 'sqlite3', 'csv', 'random', 'traceback', 'copy']);
    const isPy = ext === '.py';
    const re = isPy ? /^\s*(?:from\s+([A-Za-z0-9_.]+)\s+import|import\s+([A-Za-z0-9_.]+))/gm : /(?:from\s+['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)|import\s*\(\s*['"]([^'"]+)['"]\s*\))/g;
    const seen = new Set();
    while ((m = re.exec(text))) {
      let spec = m[1] || m[2] || m[3];
      if (!spec) continue;
      if (!isPy && (spec.startsWith('.') || spec.startsWith('/'))) continue;
      // Only a real module statement declares a dependency: prose, template strings and
      // assertions such as toMatch(/from "x"/) must never look like an import.
      const lineStart = text.lastIndexOf('\n', m.index - 1) + 1;
      if (!/^\s*(?:import|export|const|let|var|require|from|await\s+import)\b/.test(text.slice(lineStart, m.index + 12))) continue;
      if (isInStringLiteral(text, m.index, mask)) continue;
      const root = isPy ? spec.split('.')[0] : (spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);
      if (!isPy && root.startsWith('node:')) continue;
      if (builtin.has(root)) continue;
      if (isPy && !spec.includes('.') && !ctx.declaredDeps.has(root) && !ctx.pyModules?.has(root)) continue;
      const declared = ctx.declaredDeps.has(root)
        || (isPy && ctx.pyModules?.has(root))
        || [...ctx.declaredDeps].some((d) => d.startsWith(`${root}/`) || root.startsWith(`${d}/`));
      if (declared || seen.has(root)) continue;
      seen.add(root);
      push(QUALITY[0], 'high', m.index, { category: 'quality', title: `Undeclared dependency import: ${root}`, confidence: 'confirmed' });
    }
  }

  // 5. structural: complexity / size / nesting / duplicates
  const fns = extractFunctions(text, ext);
  for (const fn of fns) {
    const c = complexity(fn.body);
    const lenLines = fn.body.split('\n').length;
    if (c >= 11) push(QUALITY[4], c >= 20 ? 'high' : 'medium', fn.start, { category: 'quality', title: `High cyclomatic complexity (${c}) in ${fn.name}`, key: `complexity:${rel}:${fn.name}` });
    if (lenLines > 80) push(QUALITY[5], 'low', fn.start, { category: 'quality', title: `Oversized function (${lenLines} lines) ${fn.name}`, key: `long:${rel}:${fn.name}` });
    let depth = 0; let maxDepth = 0;
    for (const ch of fn.body) { if (ch === '{') depth++; else if (ch === '}') depth--; maxDepth = Math.max(maxDepth, depth); }
    if (maxDepth >= 5) push(QUALITY[6], 'low', fn.start, { category: 'quality', title: `Deep nesting (${maxDepth}) in ${fn.name}`, key: `nest:${rel}:${fn.name}` });
    // duplicate body fingerprint
    const norm = fn.body
      .replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '')
      .replace(/(['"])(?:\\.|(?!\1)[^\\])*\1/g, 'S')
      .replace(/\b[A-Za-z_$][A-Za-z0-9_$]*\b/g, 'I')
      .replace(/\s+/g, '');
    if (norm.length >= 60) {
      if (!ctx.dupBuckets) ctx.dupBuckets = new Map();
      const h = sha(norm, 12);
      const prev = ctx.dupBuckets.get(h);
      if (prev && prev.file !== rel) {
        push(QUALITY[3], 'medium', fn.start, {
          category: 'quality',
          title: `Duplicate body: ${fn.name} duplicates ${prev.file}:${prev.line}`,
          key: `dup:${prev.file}:${rel}:${fn.name}`,
          framework: 'DRY',
        });
      } else if (!prev) {
        ctx.dupBuckets.set(h, { file: rel, line: lineOf(text, fn.start), name: fn.name });
      }
    }
  }
  return findings;
}

export function runBuiltin(projectDir, files, stack) {
  const declaredDeps = new Set([
    ...Object.keys(stack.manifestDependencies ?? {}),
    ...Object.keys(stack.workspaceDependencies ?? {}),
    // sibling workspace packages resolve by name without being listed as a dependency
    ...(stack.workspacePackages ?? []),
  ]);
  const ctx = { declaredDeps, dupBuckets: new Map(), pyModules: new Set() };
  // python local packages count as internal modules
  for (const f of files) if (/^[^/]+\/__init__\.py$/.test(f)) ctx.pyModules.add(f.split('/')[0]);

  const findings = [];
  const scanned = [];
  for (const rel of files) {
    const ext = extname(rel);
    if (rel.split('/').pop().startsWith('.env')) {
      findings.push({
        rule: 'builtin.secret.env-file', severity: 'info', category: 'security', file: rel, line: 1,
        title: '.env file inside the audited tree', framework: 'Secret management', cwe: null,
        evidence: '.env present (values deliberately not read)',
        remediation: 'Confirm it is git-ignored and never committed.',
        confidence: 'suspected', source: 'builtin',
      });
      continue;
    }
    if (!CODE_EXT.has(ext) && !isConfigish(rel) && !['.env', '.yml', '.yaml'].includes(ext)) continue;
    if (isConfigish(rel) && !/\.(json|ya?ml|toml|txt|ini|cfg)$/i.test(rel)) continue;
    const text = readTextFile(join(projectDir, rel));
    if (text === null) continue;
    scanned.push(rel);
    findings.push(...analyzeFile(rel, text, ctx));
  }

  // project-level: no tests at all
  const codeFiles = files.filter((f) => CODE_EXT.has(extname(f)) && !isTestPath(f));
  const testFiles = files.filter((f) => isTestPath(f) && CODE_EXT.has(extname(f)));

  // project-level: test files that assert nothing
  const ASSERT = /\b(expect\s*\(|assert\b|should\b|t\.(?:is|deepEqual|true|throws)|assert_eq|assertEqual|chai\.)/;
  for (const rel of testFiles) {
    const text = readTextFile(join(projectDir, rel));
    if (text === null) continue;
    if (!ASSERT.test(text) && text.split('\n').length > 3) {
      // A file the runner never collects cannot be missing an assertion. A script under
      // tests/ that is not collected may assert through its own harness, so it stays
      // visible as info rather than disappearing or claiming to be a confirmed defect.
      const executable = isExecutableTest(rel);
      findings.push({
        rule: 'builtin.testing.no-assertion', severity: executable ? 'medium' : 'info', category: 'testing',
        file: rel, line: 1,
        title: executable ? 'Test file without any assertion' : 'No assertion helper found in a file under tests/',
        framework: 'Testing: weak assertions', cwe: null,
        evidence: 'no assertion helper found in file',
        remediation: 'Assert observable behaviour; a test that cannot fail protects nothing.',
        confidence: executable ? 'confirmed' : 'suspected', source: 'builtin',
      });
    }
  }

  if (codeFiles.length >= 5 && testFiles.length === 0) {
    findings.push({
      rule: 'builtin.testing.no-tests', severity: 'medium', category: 'testing', file: '.', line: 1,
      title: 'No test files found in a project with source code',
      framework: 'Testing pyramid / risk-based testing', cwe: null,
      evidence: `${codeFiles.length} source files, 0 test files`,
      remediation: 'Add tests for the risk-bearing paths; start with the entry points.', confidence: 'confirmed', source: 'builtin',
    });
  }
  return { findings, scanned };
}
