// Markdown rendering for the readiness report. Deterministic: the same run always renders
// the same text, so a report can be diffed between runs.
import { AREAS } from './readiness.mjs';
import { gradeFor } from './store.mjs';

const ORDER = ['critical', 'high', 'medium', 'low', 'info'];

const icon = (status) => ({
  PASS: '✅ PASS', FAIL: '❌ FAIL', 'NOT APPLICABLE': '➖ NOT APPLICABLE', 'NOT VERIFIED': '❔ NOT VERIFIED',
}[status] ?? status);

const areaTitle = (area) => `${area.charAt(0).toUpperCase()}${area.slice(1)}`;

export function renderReport(run) {
  const L = [];
  const s = run.summary;
  const overall = run.overall;

  L.push(`# Production readiness — ${run.project}`, '');
  L.push(`- **Run**: \`${run.runId}\` · mode \`${run.mode}\` · ${run.startedAt} → ${run.finishedAt} (${Math.round((run.durationMs ?? 0) / 1000)}s)`);
  L.push(`- **Repository**: \`${run.dir}\`${run.git?.isRepo ? ` · branch \`${run.git.branch}\` · HEAD \`${run.git.head}\`${run.git.dirty ? ` · **${run.git.dirty} uncommitted change(s)**` : ''}` : ' (not a git repository)'}`);
  L.push(`- **Overall**: ${overall.score === null ? 'not measured' : `${overall.score}/100 · ${gradeFor(overall.score)}`}${overall.capped ? ` — capped: ${overall.reason}` : ''}`);
  L.push(`- **Result**: ${run.result}`);
  L.push('');

  L.push('## 1. Executive summary', '');
  const blocking = run.gates.filter((g) => g.blocking && g.status !== 'PASS');
  if (run.result === 'READY') {
    L.push('All applicable blocking gates passed within the recorded audit scope. Brand activation requires a matching scoped clearance decision.', '');
  } else {
    L.push(`${blocking.length} blocking gate(s) are not satisfied: ${blocking.map((g) => `${g.id} (${g.status})`).join(', ')}.`, '');
  }
  L.push(`Findings: ${s.open} open — ${ORDER.map((k) => `${s.bySeverity[k] ?? 0} ${k}`).join(', ')}.`, '');
  if (run.topActions?.length) {
    L.push('Highest-value next actions:', '');
    for (const a of run.topActions) L.push(`1. ${a}`);
    L.push('');
  }

  L.push('## 2. Scope and method', '');
  L.push(`- Examined areas: ${run.examined.map(areaTitle).join(', ')}`);
  L.push(`- Deterministic checks executed: ${run.checked} rule(s) over ${run.fileCount} file(s)`);
  L.push(`- Secret scan: ${run.secretScan?.status ?? 'not executed'}${run.secretScan?.reason ? ` (${run.secretScan.reason})` : ''}`);
  L.push(`- Project commands: ${Object.keys(run.signals ?? {}).filter((k) => k !== '__detected').map((k) => `${k}=${run.signals[k].status}`).join(', ') || 'none executed'}`);
  L.push('- Read-only: this run changed nothing in the repository.', '');

  L.push('## 3. Readiness scores', '');
  L.push('| Area | Score | Findings |', '| --- | --- | --- |');
  for (const area of Object.keys(AREAS)) {
    const score = run.areas?.[area];
    const count = s.byArea?.[area] ?? 0;
    L.push(`| ${areaTitle(area)} | ${score === null || score === undefined ? 'not examined' : `${score}/100`} | ${count} |`);
  }
  L.push('', 'Scores are measured from findings only and are never a certification. An unexamined area scores nothing.', '');

  L.push('## 4. Gates', '');
  L.push('| Gate | Blocking | Status | Evidence |', '| --- | --- | --- | --- |');
  for (const g of run.gates) L.push(`| ${g.id} — ${g.title} | ${g.blocking ? 'yes' : 'no'} | ${icon(g.status)} | ${String(g.evidence ?? '').replace(/\|/g, '\\|').slice(0, 160)} |`);
  L.push('');

  const byArea = {};
  for (const f of run.findings) (byArea[f.area] ??= []).push(f);

  L.push('## 5. Findings by area', '');
  if (!run.findings.length) L.push('No readiness finding was produced by the checks in scope.', '');
  for (const area of Object.keys(AREAS)) {
    const list = byArea[area];
    if (!list?.length) continue;
    L.push(`### ${areaTitle(area)} (${list.length})`, '');
    L.push('| ID | Severity | Finding | Where | Framework |', '| --- | --- | --- | --- | --- |');
    for (const f of list) {
      L.push(`| \`${f.id}\` | ${f.severity} | ${f.title}${f.confidence === 'suspected' ? ' *(suspected)*' : ''} | \`${f.file}:${f.line}\` | ${f.framework} |`);
    }
    L.push('');
    for (const f of list) {
      L.push(`- **\`${f.id}\` — ${f.title}**  `);
      L.push(`  Evidence: \`${String(f.evidence ?? '').replace(/`/g, "'").slice(0, 200)}\`  `);
      L.push(`  Remediation: ${f.remediation}`);
    }
    L.push('');
  }

  L.push('## 6. Commercial protection', '');
  const com = byArea.commercial ?? [];
  const hard = com.filter((f) => ['critical', 'high'].includes(f.severity));
  L.push(hard.length
    ? `**${hard.length} high/critical protection gap(s)** — the shipped client is exposed. Resolve these before any commercial distribution.`
    : 'No high-severity commercial-protection gap was detected: no credential in client code, an integrity boundary exists and entitlement is not decided on the client alone.');
  L.push('', 'Checks cover credential-shaped literals in client bundles, integrity boundaries (CSP/headers), client-only entitlement decisions and undisclosed telemetry. They do **not** prove that a licence key cannot be bypassed — that needs a threat model and a server-side control review (see `references/commercial-protection.md`).', '');

  L.push('## 7. Privacy, legal and licensing', '');
  const row = (area) => {
    const list = byArea[area] ?? [];
    return `${areaTitle(area)}: ${list.length ? list.map((f) => `${f.severity} \`${f.id}\``).join(', ') : 'no finding'}`;
  };
  L.push(`- ${row('privacy')}`, `- ${row('legal')}`, `- ${row('licensing')}`);
  L.push('', 'These are technical observations about artefacts, not legal advice. Borderline cases must go to the `legal-compliance` skill and, where required, to qualified counsel.', '');

  L.push('## 8. Remediation plan', '');
  const order = ['critical', 'high', 'medium', 'low', 'info'];
  const planned = [...run.findings].sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity));
  if (!planned.length) L.push('Nothing to remediate.', '');
  for (const sev of order) {
    const list = planned.filter((f) => f.severity === sev);
    if (!list.length) continue;
    L.push(`**${sev.toUpperCase()}**`, '');
    for (const f of list) L.push(`- [ ] \`${f.id}\` ${f.title} — \`${f.file}\`: ${f.remediation}`);
    L.push('');
  }

  if (run.fix) {
    L.push('## 9. Isolated remediation', '');
    L.push(`- Worktree: \`${run.fix.path}\` on branch \`${run.fix.branch}\` (base \`${run.fix.base}\`)`);
    L.push(`- Primary checkout: ${run.fix.primaryUntouched ? 'unchanged (verified by tree fingerprint)' : '**changed — investigate**'}`);
    if (run.fix.applied?.length) L.push(`- Applied inside the worktree: ${run.fix.applied.map((a) => `\`${a.path}\` (${a.action})`).join(', ')}`);
    L.push('- Nothing was pushed, merged, tagged or released; the worktree branch is local.', '');
  }

  L.push(`## ${run.fix ? 10 : 9}. Council review`, '');
  L.push('The deterministic result above is the evidence base. Where a judgement is unavoidable — licence compatibility, privacy adequacy, whether a residual risk is acceptable — convene the existing AI Council roles named in `references/council-review.md` and record the decision with the `ai-council` decision-record format. This skill never runs the Council itself.', '');
  if (run.council?.decisions?.length) {
    L.push('| Decision | Roles | Outcome |', '| --- | --- | --- |');
    for (const d of run.council.decisions) L.push(`| ${d.question} | ${(d.roles ?? []).join(', ')} | ${d.outcome} |`);
    L.push('');
  }

  L.push(`## ${run.fix ? 11 : 10}. Not verified`, '');
  if (run.limitations?.length) for (const l of run.limitations) L.push(`- ${l}`);
  else L.push('- Nothing was skipped in the examined areas.');
  L.push('');

  L.push(`## ${run.fix ? 12 : 11}. History`, '');
  if (!run.history?.previousRunId) {
    L.push('First recorded run for this project — the next run will show a trend.', '');
  } else {
    L.push(`- Previous run: \`${run.history.previousRunId}\` (${run.history.previousScore ?? 'not measured'} → ${overall.score ?? 'not measured'})`);
    L.push(`- New findings: ${run.history.newCount} · resolved: ${run.history.resolvedCount}`);
    if (run.history.newIds?.length) L.push(`- New: ${run.history.newIds.slice(0, 12).map((i) => `\`${i}\``).join(', ')}`);
    L.push('');
  }

  L.push('## 12. Reproduction', '', '```');
  L.push(`node ~/.agents/skills/production-readiness-council/scripts/prc.mjs audit --project "${run.dir}" --mode ${run.mode} --invoked`);
  L.push('```', '');
  return `${L.join('\n')}\n`;
}

export function renderPortfolio(runs, meta) {
  const L = [];
  L.push('# Production readiness — portfolio', '');
  L.push(`- **Run**: \`${meta.runId}\` · ${meta.startedAt}`);
  L.push(`- **Projects**: ${runs.length} examined`);
  L.push('');
  L.push('| Project | Result | Score | Blocking gates failing | High+ findings |', '| --- | --- | --- | --- | --- |');
  for (const r of runs) {
    const failing = r.gates.filter((g) => g.blocking && g.status === 'FAIL').map((g) => g.id);
    const high = r.findings.filter((f) => ['critical', 'high'].includes(f.severity)).length;
    L.push(`| ${r.project} | ${r.result} | ${r.overall?.score ?? 'n/a'} | ${failing.join(', ') || '—'} | ${high} |`);
  }
  L.push('');
  const worst = [...runs].sort((a, b) => (a.overall?.score ?? 999) - (b.overall?.score ?? 999));
  if (worst.length) {
    L.push('## Highest risk', '');
    for (const r of worst.slice(0, 5)) {
      L.push(`- **${r.project}** — ${r.result}, score ${r.overall?.score ?? 'n/a'}: ${r.gates.filter((g) => g.blocking && g.status !== 'PASS').map((g) => `${g.id} (${g.status})`).join(', ') || 'no blocking gap'}`);
    }
    L.push('');
  }
  L.push('## Notes', '');
  L.push('- Each project row comes from an independent run of the same engine; nothing is aggregated that was not measured.');
  L.push('- No repository was pushed, published or made public by this run.', '');
  return `${L.join('\n')}\n`;
}
