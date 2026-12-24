// Deterministic report rendering. The same run data always yields the same text,
// which is what makes before/after comparisons trustworthy.
import { gradeFor } from './gates.mjs';

const sevBadge = (s) => ({ critical: '**CRITICAL**', high: '**high**', medium: 'medium', low: 'low', info: 'info' }[s] ?? s);
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|');

function findingsTable(findings) {
  if (!findings.length) return '_No findings in scope._\n';
  const rows = findings.map((f) => `| ${f.id} | ${sevBadge(f.severity)} | ${f.confidence} | \`${esc(f.file)}:${f.line}\` | ${esc(f.title)} | ${esc(f.framework || '—')} |`);
  return ['| ID | Severity | Confidence | Location | Finding | Framework |', '|---|---|---|---|---|---|', ...rows].join('\n') + '\n';
}

function detailBlock(f) {
  const lines = [
    `#### ${f.id} — ${f.title}`,
    '',
    `- **Severity / confidence:** ${f.severity} / ${f.confidence}`,
    `- **Category:** ${f.category}${f.cwe ? ` · ${f.cwe}` : ''}`,
    `- **Location:** \`${f.file}:${f.line}\``,
    `- **Framework requirement:** ${f.framework || '—'}`,
    `- **Detected by:** ${f.source}`,
    `- **Status:** ${f.status}${f.state ? ` (${f.state})` : ''}${f.firstSeen ? ` · first seen ${f.firstSeen}` : ''}`,
  ];
  if (f.explanation) lines.push(`- **Why it matters:** ${f.explanation}`);
  if (f.rootCause) lines.push(`- **Root cause:** ${f.rootCause}`);
  if (f.impact) lines.push(`- **Impact:** ${f.impact}`);
  if (f.evidence) lines.push(`- **Evidence:** \`${f.evidence}\``);
  if (f.reproduce) lines.push(`- **Reproduce:** ${f.reproduce}`);
  if (f.remediation) lines.push(`- **Remediation:** ${f.remediation}`);
  if (f.effort) lines.push(`- **Effort:** ${f.effort} · **Regression risk:** ${f.regressionRisk ?? 'n/a'}`);
  if (f.verification) lines.push(`- **Verify by:** ${f.verification}`);
  return lines.join('\n') + '\n';
}

function gateTable(gates) {
  return ['| Gate | Blocking | Status | Evidence |', '|---|---|---|---|',
    ...gates.map((g) => `| ${g.id} | ${g.blocking ? 'yes' : 'no'} | **${g.status}** | ${esc(g.evidence)} |`)].join('\n') + '\n';
}

function dimensionTable(dimensions) {
  return ['| Dimension | Score | Grade |', '|---|---|---|',
    ...Object.entries(dimensions).map(([k, v]) => `| ${k} | ${v === null ? 'not measured' : v} | ${gradeFor(v)} |`)].join('\n') + '\n';
}

export function renderMarkdown(run) {
  const s = run.summary ?? {};
  const o = run.overall ?? {};
  const byCat = (cat) => (run.findings ?? []).filter((f) => f.category === cat);
  const blocking = (run.gates ?? []).filter((g) => g.blocking && g.status !== 'PASS');
  const out = [];

  out.push(`# Engineering health audit — ${run.project}`);
  out.push('');
  out.push(`- **Run:** \`${run.runId}\` · mode \`${run.mode}\``);
  out.push(`- **Project path:** \`${run.dir}\``);
  out.push(`- **Repository state:** ${run.baseline?.gitHead ? `\`${run.baseline.gitHead}\`` : 'no git'} · ${run.baseline?.dirty ? 'dirty working tree' : 'clean working tree'} · branch \`${run.baseline?.branch ?? 'n/a'}\``);
  out.push(`- **Started / finished:** ${run.startedAt} → ${run.finishedAt} (${Math.round((run.durationMs ?? 0) / 1000)}s)`);
  out.push(`- **Stack:** ${run.stack?.primaryLanguage ?? '?'}${run.stack?.frameworks?.length ? ` · ${run.stack.frameworks.join(', ')}` : ''}${run.stack?.ecosystems?.length ? ` · ${run.stack.ecosystems.join('/')}` : ''}`);
  out.push('');

  out.push('## 1. Executive summary');
  out.push('');
  out.push(`**Overall engineering health: ${o.score === null ? 'not measured' : `${o.score}/100 (${gradeFor(o.score)})`}**${o.capped ? ` — ${o.reason}` : ''}`);
  out.push('');
  out.push(`- Findings: ${s.total ?? 0} total, ${s.open ?? 0} open — ${['critical', 'high', 'medium', 'low', 'info'].map((x) => `${s.bySeverity?.[x] ?? 0} ${x}`).join(', ')}`);
  out.push(`- Confirmed: ${s.confirmed ?? 0} · suspected: ${s.suspected ?? 0}`);
  out.push(`- Release readiness: **${(run.gates ?? []).find((g) => g.id === 'release-ready')?.status ?? 'NOT VERIFIED'}**`);
  if (blocking.length) out.push(`- Blocking issues: ${blocking.map((g) => `\`${g.id}\` (${g.status})`).join(', ')}`);
  out.push('');

  out.push('## 2. Scope and method');
  out.push('');
  out.push(`Mode \`${run.mode}\` covers: ${(run.scopeCategories ?? []).join(', ')}. Phases executed: discovery → baseline → automated analysis → semantic analysis → validation → prioritisation${run.phases?.includes('remediation') ? ' → remediation' : ''} → verification → reporting.`);
  out.push('');
  out.push(`Files considered: ${run.scan?.files ?? 'n/a'} · analysed by built-in analyzers: ${run.scan?.scanned ?? 'n/a'}.`);
  out.push('');

  out.push('## 3. Tools applied');
  out.push('');
  out.push('| Tool | Status | Version | Note |');
  out.push('|---|---|---|---|');
  for (const t of run.tools ?? []) out.push(`| ${t.id} | ${t.status} | ${esc(t.version ?? '—')} | ${esc(t.note ?? t.reason ?? '')} |`);
  out.push('');
  out.push('An unavailable tool yields `NOT VERIFIED`, never `PASS`. Built-in analyzers are dependency-free and always run.');
  out.push('');

  out.push('## 4. Quality gates');
  out.push('');
  out.push(gateTable(run.gates ?? []));
  out.push('');

  out.push('## 5. Scores by dimension');
  out.push('');
  out.push(dimensionTable(run.dimensions ?? {}));
  out.push('');
  out.push(`Scoring is deterministic and documented in \`references/scoring.md\`. A confirmed critical caps the overall score. Scores are an engineering aid, not a certification.`);
  out.push('');

  const sections = [
    ['6. Security findings', 'security'],
    ['7. Stability and reliability findings', 'stability'],
    ['8. Code quality and maintainability findings', 'quality'],
    ['9. Architecture findings', 'architecture'],
    ['10. Performance findings', 'performance'],
    ['11. Testing findings', 'testing'],
    ['12. Supply chain findings', 'supply-chain'],
  ];
  for (const [title, cat] of sections) {
    const items = byCat(cat);
    out.push(`## ${title}`);
    out.push('');
    out.push(findingsTable(items));
  }

  out.push('## 13. Prioritised remediation backlog');
  out.push('');
  const backlog = [...(run.findings ?? [])]
    .filter((f) => !['fixed', 'false-positive', 'accepted'].includes(f.status))
    .sort((a, b) => ({ critical: 0, high: 1, medium: 2, low: 3, info: 4 }[a.severity] - { critical: 0, high: 1, medium: 2, low: 3, info: 4 }[b.severity]))
    .slice(0, 40);
  if (!backlog.length) out.push('_Empty: no open findings._');
  else {
    out.push('| # | ID | Severity | Category | Action | Effort |');
    out.push('|---|---|---|---|---|---|');
    backlog.forEach((f, i) => out.push(`| ${i + 1} | ${f.id} | ${f.severity} | ${f.category} | ${esc(f.remediation || f.title)} | ${f.effort ?? '?'} |`));
  }
  out.push('');

  out.push('## 14. Implemented fixes');
  out.push('');
  out.push(run.fixes?.length ? run.fixes.map((f) => `- \`${f.id}\` ${f.action} — ${f.result}`).join('\n') : '_No changes were made. Audit mode is read-only by default._');
  out.push('');

  out.push('## 15. Verification and baseline comparison');
  out.push('');
  if (run.previous) {
    out.push(`Compared against run \`${run.previous.runId}\` (${run.previous.finishedAt}):`);
    out.push('');
    out.push(`- New findings: ${(run.findings ?? []).filter((f) => f.state === 'new').length}`);
    out.push(`- Recurring findings: ${(run.findings ?? []).filter((f) => f.state === 'recurring').length}`);
    out.push(`- No longer detected: ${(run.resolved ?? []).length}`);
    out.push(`- Score: ${run.previous.overall?.score ?? 'n/a'} → ${o.score ?? 'n/a'}`);
  } else {
    out.push('_First recorded run for this project: this report is the baseline._');
  }
  out.push('');

  out.push('## 16. Detailed findings');
  out.push('');
  const details = (run.findings ?? []).filter((f) => ['critical', 'high', 'medium'].includes(f.severity)).slice(0, 60);
  out.push(details.length ? details.map(detailBlock).join('\n') : '_No critical, high or medium findings in scope._\n');

  out.push('## 17. Remaining risks and accepted risks');
  out.push('');
  const accepted = (run.findings ?? []).filter((f) => f.status === 'accepted');
  out.push(accepted.length ? accepted.map((f) => `- \`${f.id}\` ${f.title} — accepted: ${f.acceptedReason ?? 'reason not recorded'}`).join('\n') : '_No risk was explicitly accepted._');
  out.push('');
  out.push((run.risks ?? []).length ? run.risks.map((r) => `- ${r}`).join('\n') : '_No additional risks recorded._');
  out.push('');

  out.push('## 18. Audit limitations');
  out.push('');
  out.push((run.limits ?? []).length ? run.limits.map((l) => `- ${l}`).join('\n') : '- none recorded');
  out.push('');

  out.push('## 19. Recommended next actions');
  out.push('');
  out.push((run.nextActions ?? []).length ? run.nextActions.map((a) => `- ${a}`).join('\n') : '- none');
  out.push('');
  out.push('---');
  out.push('');
  out.push(`Generated by \`engineering-health-audit\` (deterministic renderer). Raw data: \`runs/${run.runId}/run.json\`. Secrets are redacted before writing.`);
  out.push('');
  return out.join('\n');
}

export function renderPortfolio(runs) {
  const out = ['# Engineering health — portfolio report', '',
    `Generated ${new Date().toISOString().slice(0, 10)} over ${runs.length} project(s).`, ''];
  out.push('| Project | Mode | Score | Critical | High | Release ready | Run |');
  out.push('|---|---|---|---|---|---|---|');
  const sorted = [...runs].sort((a, b) => {
    const risk = (r) => (r.summary?.bySeverity?.critical ?? 0) * 100 + (r.summary?.bySeverity?.high ?? 0) * 10 - (r.overall?.score ?? 0) / 100;
    return risk(b) - risk(a);
  });
  for (const r of sorted) {
    const rr = (r.gates ?? []).find((g) => g.id === 'release-ready')?.status ?? 'NOT VERIFIED';
    out.push(`| ${r.project} | ${r.mode} | ${r.overall?.score ?? 'n/a'} | ${r.summary?.bySeverity?.critical ?? 0} | ${r.summary?.bySeverity?.high ?? 0} | ${rr} | \`${r.runId}\` |`);
  }
  out.push('');
  const worst = sorted[0];
  if (worst) {
    out.push('## Highest-risk project');
    out.push('');
    out.push(`**${worst.project}** — score ${worst.overall?.score ?? 'n/a'}, ${worst.summary?.bySeverity?.critical ?? 0} critical and ${worst.summary?.bySeverity?.high ?? 0} high findings; release readiness ${(worst.gates ?? []).find((g) => g.id === 'release-ready')?.status ?? 'NOT VERIFIED'}.`);
    out.push('');
    const top = (worst.findings ?? []).filter((f) => ['critical', 'high'].includes(f.severity)).slice(0, 10);
    if (top.length) out.push(top.map((f) => `- \`${f.id}\` ${f.severity}: ${f.title} (\`${f.file}:${f.line}\`)`).join('\n'));
    out.push('');
  }
  out.push('Per-project reports live in the audit history directory; this file only consolidates.');
  out.push('');
  return out.join('\n');
}
