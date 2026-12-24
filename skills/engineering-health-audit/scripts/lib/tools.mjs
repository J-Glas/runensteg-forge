// External analysis tool adapters. Every adapter is optional: when a tool or the
// network is unavailable the check is reported as NOT VERIFIED — never as PASS.
import { join } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { which, run, isFile, AGENTS_HOME, readJson, redact } from './util.mjs';
import { IS_WIN } from './util.mjs';

// The toolchain stays at the real home even when AGENTS_HOME is redirected (tests),
// so that an isolated audit still uses the vetted binaries.
const TOOLCHAIN_BIN = process.env.EHA_TOOLCHAIN_BIN
  || join(AGENTS_HOME, 'compliance-toolchain', 'bin');
const HOME_TOOLCHAIN_BIN = join(homedir(), '.agents', 'compliance-toolchain', 'bin');

/** Locate a binary on PATH, then in the local compliance toolchain. */
export function resolveBin(name) {
  const onPath = which(name);
  if (onPath) return onPath;
  for (const dir of [TOOLCHAIN_BIN, HOME_TOOLCHAIN_BIN]) {
    for (const candidate of IS_WIN ? [`${name}.exe`, name] : [name]) {
      const p = join(dir, candidate);
      if (isFile(p)) return p;
    }
  }
  return null;
}

const firstLine = (s) => (s || '').split(/\r?\n/).find((l) => l.trim()) ?? '';

/** Detect version strings without trusting them for behaviour decisions. */
export function toolVersion(bin) {
  for (const args of [['--version'], ['version'], ['-version']]) {
    const r = run(bin, args, { timeout: 15000 });
    const line = firstLine(r.stdout || r.stderr);
    if (line) return line.trim().slice(0, 120);
  }
  return 'unknown';
}

function parseJsonLoose(text) {
  if (!text) return null;
  try { return JSON.parse(text); } catch {}
  const start = text.search(/[[{]/);
  if (start > 0) { try { return JSON.parse(text.slice(start)); } catch {} }
  return null;
}

/** gitleaks: verified secret scan over the working tree. */
export function runGitleaks(projectDir, workDir) {
  const bin = resolveBin('gitleaks');
  if (!bin) return { status: 'NOT VERIFIED', reason: 'gitleaks not installed (see references/tool-selection.md)' };
  const report = join(workDir, 'gitleaks.json');
  const cfg = join(projectDir, '.gitleaks.toml');
  // `dir` scans the working tree only. `detect` would follow the git repository and
  // silently audit a parent repository's whole history — out of scope and slow.
  const args = ['dir', projectDir, '--report-format', 'json', '--report-path', report,
    '--no-banner', '--redact', '--exit-code', '0', '--max-target-megabytes', '4'];
  if (isFile(cfg)) args.push('--config', cfg);
  const r = run(bin, args, { cwd: projectDir, timeout: 180000 });
  const data = readJson(report, null);
  if (data === null) {
    return { status: 'NOT VERIFIED', reason: `gitleaks produced no report (exit ${r.status}) ${firstLine(r.stderr)}`.slice(0, 300), version: toolVersion(bin) };
  }
  const IN_SCOPE = (file) => !/(^|\/)(node_modules|dist|build|out|coverage|vendor|target|\.git|\.venv|__pycache__)(\/|$)/.test(file);
  const findings = (Array.isArray(data) ? data : []).filter((leak) => IN_SCOPE(String(leak.File ?? '').replace(/\\/g, '/')))
    .map((leak) => ({
    rule: `gitleaks.${leak.RuleID ?? 'unknown'}`,
    // generic-api-key matches prose and test doubles: report it as suspected, never as
    // a confirmed critical, so real provider keys stay distinguishable.
    severity: /generic-api-key/i.test(leak.RuleID ?? '') ? 'medium'
      : /aws|private-key|openai|github|slack|stripe/i.test(leak.RuleID ?? '') ? 'critical' : 'high',
    category: 'security',
    // paths relative to the project: reports must stay portable
    file: String(leak.File ?? '').replace(/\\/g, '/').split(`${projectDir.replace(/\\/g, '/')}/`).pop(),
    line: leak.StartLine ?? 1,
    title: `Secret detected by gitleaks: ${leak.Description ?? leak.RuleID}`,
    framework: 'CWE-798 / OWASP ASVS V6.4.1',
    cwe: 'CWE-798',
    evidence: redact(`match length ${String(leak.Match ?? leak.Secret ?? '').length}, entropy ${leak.Entropy ?? 'n/a'}, file type ${(leak.File ?? '').split('.').pop()}`),
    remediation: 'Rotate the credential, remove it from history, and load it from the environment or a secret store.',
    confidence: /generic-api-key/i.test(leak.RuleID ?? '') ? 'suspected' : 'confirmed',
    source: 'gitleaks',
    key: `${leak.RuleID}:${leak.File}:${leak.StartLine}`,
  }));
  return { status: 'PASS', version: toolVersion(bin), findings, note: `${findings.length} raw leak(s)` };
}

/** osv-scanner: dependency vulnerabilities (needs the OSV database, network). */
export function runOsv(projectDir, workDir, { offline = false } = {}) {
  const bin = resolveBin('osv-scanner');
  if (!bin) return { status: 'NOT VERIFIED', reason: 'osv-scanner not installed' };
  if (offline) return { status: 'NOT VERIFIED', reason: 'offline mode requested; dependency database not queryable' };
  const out = join(workDir, 'osv.json');
  const args = ['scan', 'source', '-r', projectDir, '--format', 'json', '--output-file', out];
  const r = run(bin, args, { cwd: projectDir, timeout: 240000 });
  const data = readJson(out, null) ?? parseJsonLoose(r.stdout);
  if (/No package sources found/i.test(`${r.stderr}${r.stdout}`)) {
    return { status: 'NOT APPLICABLE', reason: 'no package manifest/lockfile to resolve', version: toolVersion(bin) };
  }
  if (!data) return { status: 'NOT VERIFIED', reason: `osv-scanner failed (exit ${r.status}) ${firstLine(r.stderr)}`.slice(0, 300), version: toolVersion(bin) };
  const findings = [];
  for (const res of data.results ?? []) {
    for (const pkg of res.packages ?? []) {
      for (const v of pkg.vulnerabilities ?? []) {
        const sevText = String(v.database_specific?.severity ?? '').toUpperCase();
        const hasCvss = (v.severity ?? []).some((s) => s.score);
        const severity = sevText === 'CRITICAL' ? 'critical' : sevText === 'HIGH' ? 'high'
          : sevText === 'MODERATE' || sevText === 'MEDIUM' ? 'medium' : hasCvss ? 'medium' : 'low';
        findings.push({
          rule: `osv.${(v.id ?? 'unknown').split('-')[0].toLowerCase()}`,
          severity,
          category: 'supply-chain',
          file: (pkg.package?.name ? 'manifest' : 'manifest'),
          line: 1,
          title: `${v.id ?? 'vulnerability'} in ${pkg.package?.name ?? '?'}@${pkg.package?.version ?? '?'}${v.summary ? ` — ${v.summary}` : ''}`.slice(0, 240),
          framework: 'OWASP SCVS / CVSS',
          cwe: null,
          evidence: redact((v.aliases ?? []).join(', ') || v.id || ''),
          remediation: (v.references ?? []).find((x) => x.type === 'ADVISORY')?.url
            ? `Upgrade per advisory ${(v.references ?? []).find((x) => x.type === 'ADVISORY').url}` : 'Upgrade the dependency to a fixed version.',
          confidence: 'confirmed',
          source: 'osv-scanner',
          key: `${v.id}:${pkg.package?.name}:${pkg.package?.version}`,
        });
      }
    }
  }
  return { status: 'PASS', version: toolVersion(bin), findings, note: `${findings.length} vulnerability record(s)` };
}

/** syft: SBOM inventory + licence census (local only, no network). */
export function runSyft(projectDir, workDir) {
  const bin = resolveBin('syft');
  if (!bin) return { status: 'NOT VERIFIED', reason: 'syft not installed' };
  const out = join(workDir, 'sbom.cyclonedx.json');
  const r = run(bin, [`dir:${projectDir}`, '-o', `cyclonedx-json=${out}`, '-q'], { cwd: projectDir, timeout: 240000 });
  const data = readJson(out, null);
  if (!data) return { status: 'NOT VERIFIED', reason: `syft failed (exit ${r.status}) ${firstLine(r.stderr)}`.slice(0, 300) };
  const components = data.components ?? [];
  const licences = new Map();
  for (const c of components) {
    for (const l of c.licenses ?? []) {
      const id = l.license?.id ?? l.license?.name ?? 'unknown';
      licences.set(id, (licences.get(id) ?? 0) + 1);
    }
  }
  const copyleft = [...licences.keys()].filter((l) => /GPL|AGPL|SSPL|EUPL|OSL/i.test(l) && !/LGPL/i.test(l));
  const findings = copyleft.map((lic) => ({
    rule: 'supply-chain.copyleft-license', severity: 'medium', category: 'supply-chain', file: 'SBOM', line: 1,
    title: `Copyleft licence present in dependency graph: ${lic}`,
    framework: 'Licence compliance / OpenSSF', cwe: null,
    evidence: `${licences.get(lic)} component(s)`, remediation: 'Review obligations for distribution; confirm with the legal-compliance skill.',
    confidence: 'confirmed', source: 'syft', key: `license:${lic}`,
  }));
  return {
    status: 'PASS', version: toolVersion(bin), findings,
    inventory: { components: components.length, licences: Object.fromEntries([...licences].sort((a, b) => b[1] - a[1]).slice(0, 25)) },
  };
}

/** semgrep: only with a local ruleset — never silently pulls remote configs. */
export function runSemgrep(projectDir, workDir) {
  const bin = resolveBin('semgrep');
  if (!bin) return { status: 'NOT VERIFIED', reason: 'semgrep not installed (pip install semgrep)' };
  const localRules = ['.semgrep.yml', '.semgrep.yaml', 'semgrep.yml'].map((f) => join(projectDir, f)).find(isFile);
  if (!localRules) return { status: 'NOT VERIFIED', reason: 'no local .semgrep.yml ruleset; remote configs are not fetched automatically' };
  const out = join(workDir, 'semgrep.json');
  const r = run(bin, ['scan', '--json', '--output', out, '--config', localRules, '--metrics=off', '--disable-version-check', '--quiet', projectDir],
    { cwd: projectDir, timeout: 300000 });
  const data = readJson(out, null);
  if (!data) return { status: 'NOT VERIFIED', reason: `semgrep failed (exit ${r.status}) ${firstLine(r.stderr)}`.slice(0, 300) };
  const mapSev = { ERROR: 'high', WARNING: 'medium', INFO: 'low' };
  const findings = (data.results ?? []).map((res) => ({
    rule: `semgrep.${res.check_id ?? 'unknown'}`,
    severity: mapSev[res.extra?.severity] ?? 'medium',
    category: 'security',
    file: res.path ?? '',
    line: res.start?.line ?? 1,
    title: (res.extra?.message ?? res.check_id ?? 'semgrep finding').split('\n')[0].slice(0, 200),
    framework: (res.extra?.metadata?.owasp ?? []).join(', ') || 'semgrep rule',
    cwe: Array.isArray(res.extra?.metadata?.cwe) ? res.extra.metadata.cwe[0] : (res.extra?.metadata?.cwe ?? null),
    evidence: redact((res.extra?.lines ?? '').trim().slice(0, 300)),
    remediation: res.extra?.metadata?.fix ?? 'Follow the rule guidance.',
    confidence: res.extra?.metadata?.confidence === 'LOW' ? 'suspected' : 'confirmed',
    source: 'semgrep',
    key: `${res.check_id}:${res.path}:${res.start?.line}`,
  }));
  return { status: 'PASS', version: toolVersion(bin), findings, note: `${findings.length} match(es)` };
}

/** Command-based gates executed from the project's own toolchain. */
export function runStep(label, argv, cwd, timeout = 600000) {
  const [cmd, ...args] = argv;
  const bin = resolveBin(cmd);
  if (!bin) return { label, status: 'NOT VERIFIED', reason: `${cmd} not available`, output: '' };
  let r;
  try {
    r = run(bin, args, { cwd, timeout });
  } catch (error) {
    return { label, status: 'NOT VERIFIED', reason: String(error.message ?? error).slice(0, 300), output: '' };
  }
  const ok = r.status === 0 && !r.error;
  const tail = redact(`${r.stdout}\n${r.stderr}`.trim()).slice(-4000);
  // A command that could not be started is NOT VERIFIED — only a real non-zero
  // exit from an executed command is a FAIL.
  if (r.error && /ENOENT|EINVAL|EACCES|EPERM/i.test(r.error)) {
    return { label, status: 'NOT VERIFIED', reason: r.error.slice(0, 300), output: tail };
  }
  if (r.timedOut) return { label, status: 'FAIL', reason: `timed out after ${timeout}ms`, output: tail };
  if (r.error) return { label, status: 'NOT VERIFIED', reason: r.error.slice(0, 300), output: tail };
  return { label, status: ok ? 'PASS' : 'FAIL', reason: ok ? '' : `exit ${r.status}`, output: tail, ms: r.ms };
}

/** Collect the tool capability matrix used by reports and the doctor command. */
export function capabilityMatrix() {
  const rows = [];
  for (const [id, name, note] of [
    ['builtin', 'built-in analyzers', 'always available, dependency-free'],
    ['gitleaks', 'gitleaks', 'secret scanning'],
    ['osv-scanner', 'osv-scanner', 'dependency vulnerabilities (network)'],
    ['syft', 'syft', 'SBOM + licence census (local)'],
    ['semgrep', 'semgrep', 'needs a local .semgrep.yml'],
    ['knip', 'knip', 'unused files/exports (node)'],
    ['tsc', 'tsc', 'type check (node)'],
    ['vitest', 'vitest', 'tests (node)'],
    ['pytest', 'pytest', 'tests (python)'],
    ['ruff', 'ruff', 'lint (python)'],
    ['bandit', 'bandit', 'SAST (python)'],
    ['cargo', 'cargo', 'build/test/audit (rust)'],
    ['go', 'go', 'build/test (go)'],
    ['shellcheck', 'shellcheck', 'shell lint'],
  ]) {
    const bin = id === 'builtin' ? 'built-in' : resolveBin(name.split(' ')[0]);
    rows.push({ id, tool: name, available: Boolean(bin), path: bin === 'built-in' ? null : (bin ?? null), note });
  }
  return rows;
}

export function toolchainPaths() {
  return { complianceToolchain: TOOLCHAIN_BIN, exists: existsSync(TOOLCHAIN_BIN) };
}
