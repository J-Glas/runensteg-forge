// Publication report rendering (Markdown) — deterministic from the run record.
import { redact } from './git.mjs';

const s = (v) => String(v ?? '—').replace(/\|/g, '\\|');

function gateTable(gates) {
  return ['| Gate | Blocking | Status | Evidence |', '|---|---|---|---|',
    ...gates.map((g) => `| ${g.id} | ${g.blocking ? 'yes' : 'no'} | **${g.status}** | ${s(g.evidence)} |`)].join('\n');
}

function commitTable(plan) {
  return ['| # | Type | Scope | Files | Proposed message |', '|---|---|---|---|---|',
    ...plan.commits.map((c, i) => `| ${i + 1} | ${c.type} | ${c.scope} | ${c.files.length} | ${s(c.message ?? '(model to refine)')} |`)].join('\n');
}

function fileList(title, rows, empty = '_none_') {
  if (!rows.length) return `**${title}:** ${empty}`;
  return [`**${title}:**`, '', ...rows.map((r) => `- \`${r.file ?? r.path}\`${r.why ? ` — ${r.why}` : ''}`)].join('\n');
}

export function renderMarkdown(run) {
  const o = [];
  o.push(`# Publication report — ${run.repo.name}`);
  o.push('');
  o.push(`- **Run:** \`${run.runId}\` · mode \`${run.mode}\` · result **${run.result}**`);
  o.push(`- **Repository:** \`${run.repo.dir}\``);
  o.push(`- **Branch:** \`${run.repo.branch}\`${run.repo.defaultBranch ? ` (default \`${run.repo.defaultBranch}\`)` : ''}`);
  o.push(`- **Remote destination:** ${run.target?.remote ? `\`${run.target.remote}\` → \`${s(run.target.url)}\`` : '_none_'}`);
  o.push(`- **Started / finished:** ${run.startedAt} → ${run.finishedAt}`);
  o.push('');

  o.push('## 1. Initial state');
  o.push('');
  o.push(`- HEAD: \`${run.repo.head?.slice(0, 12) ?? '—'}\`${run.repo.upstream ? ` · upstream \`${run.repo.upstream}\`` : ' · no upstream'}`);
  o.push(`- Ahead / behind: ${run.repo.ahead ?? 'n/a'} / ${run.repo.behind ?? 'n/a'}`);
  o.push(`- Working tree: ${run.initial.staged} staged, ${run.initial.unstaged} unstaged, ${run.initial.untracked} untracked`);
  o.push(`- Active git operation: ${['rebase', 'cherryPick', 'merge', 'revert', 'bisect'].filter((k) => run.repo.operations?.[k]).join(', ') || 'none'}`);
  o.push(`- Stashes: ${run.repo.stash?.length ?? 0} · worktrees: ${run.repo.worktrees?.length ?? 0} · hooks: ${run.repo.hooks?.map((h) => h.name).join(', ') || 'none'}`);
  o.push(`- Signing: ${run.repo.signing?.commitSign ?? 'off'}${run.repo.signing?.signingKey ? ' (key configured)' : ''} · author: ${s(run.repo.signing?.user)} <${s(run.repo.signing?.email)}>`);
  o.push(`- Outgoing history: ${run.outgoing.scope} — ${run.outgoing.commits.length} commit(s)`);
  o.push('');

  o.push('## 2. Security audit');
  o.push('');
  o.push('| Check | Status | Evidence |');
  o.push('|---|---|---|');
  o.push(`| working tree secrets | ${run.security.worktree?.status ?? 'NOT VERIFIED'} | ${s(run.security.worktree?.reason ?? run.security.worktree?.secretGate ?? '')} |`);
  o.push(`| outgoing history secrets | ${run.security.history?.status ?? 'NOT VERIFIED'} | ${s(run.security.history?.note ?? run.security.history?.reason ?? '')} |`);
  o.push(`| prohibited files | ${run.security.files?.filter((f) => f.rule === 'blocked-path').length ? 'FAIL' : 'PASS'} | ${s(String(run.security.files?.length ?? 0) + ' file finding(s)')} |`);
  o.push('');
  const secretFindings = (run.security.history?.findings ?? []).concat(run.security.files ?? []);
  if (secretFindings.length) {
    o.push('| Severity | Rule | Location | Title |');
    o.push('|---|---|---|---|');
    for (const f of secretFindings) {
      o.push(`| ${f.severity} | ${f.rule} | \`${s(f.commit ? String(f.commit).slice(0, 8) + ':' : '')}${s(f.file)}${f.line ? ':' + f.line : ''}\` | ${s(f.title)} |`);
    }
    o.push('');
    o.push('Values are redacted everywhere; nothing here contains the credential itself.');
  } else o.push('_No secret or prohibited file detected in the publication scope._');
  o.push('');

  o.push('## 3. Quality gates');
  o.push('');
  o.push(gateTable(run.gates));
  o.push('');
  o.push(`Verdict: **${run.verdict}**${run.blockers.length ? ` — blocking: ${run.blockers.map((b) => `\`${b.split(':')[0]}\``).join(', ')}` : ''}`);
  if (run.unverified.length) o.push(`\nUnverified (never treated as a pass): ${run.unverified.map((b) => `\`${b.split(':')[0]}\``).join(', ')}`);
  o.push('');

  o.push('## 4. Reviewed changes');
  o.push('');
  o.push(`- Publishable: ${run.scope.publishable.length} · excluded: ${run.scope.excluded.length} · local-only: ${run.scope.localOnly.length} · blocked: ${run.scope.blocked.length}`);
  o.push('');
  o.push(fileList('Excluded from publication', run.scope.excluded, 'nothing excluded'));
  o.push('');
  o.push(fileList('Local-only (requires explicit approval to publish)', run.scope.localOnly, 'nothing'));
  o.push('');
  o.push(fileList('Blocked (must never be published)', run.scope.blocked, 'nothing'));
  o.push('');

  o.push('## 5. Commit plan');
  o.push('');
  o.push(commitTable(run.plan));
  o.push('');
  if (run.plan.notes?.length) o.push(`Notes: ${run.plan.notes.join(' ')}`);
  o.push('');

  o.push('## 6. Created commits');
  o.push('');
  if (run.commits.length) {
    o.push('| Hash | Message | Files |');
    o.push('|---|---|---|');
    for (const c of run.commits) o.push(`| \`${c.short}\` | ${s(c.subject)} | ${c.files.length} |`);
  } else o.push('_No commit was created._');
  o.push('');

  o.push('## 7. Push and remote verification');
  o.push('');
  if (run.push) {
    o.push(`- Push: ${run.push.ok ? 'accepted by the remote' : 'rejected/failed'}${run.push.reason ? ` — ${s(run.push.reason)}` : ''}`);
    if (run.push.verify) {
      o.push(`- Remote verification: ${run.push.verify.verified ? `verified, remote holds \`${String(run.push.verify.remoteSha).slice(0, 12)}\`` : `**not verified** — ${s(run.push.verify.reason)}`}`);
    } else o.push('- Remote verification: not performed');
    o.push(`- CI / deployment status: **NOT VERIFIED** — a successful push proves the ref moved, nothing about the pipeline.`);
  } else o.push('_No push was attempted._');
  o.push('');

  o.push('## 8. Remaining local changes');
  o.push('');
  o.push(`- ${run.remaining.staged} staged · ${run.remaining.unstaged} unstaged · ${run.remaining.untracked} untracked after the run`);
  if (run.remaining.sample?.length) o.push(`- Examples: ${run.remaining.sample.slice(0, 12).map((p) => `\`${p}\``).join(', ')}`);
  o.push('');

  o.push('## 9. Council decision');
  o.push('');
  o.push(run.council?.summary ? run.council.summary : '_Routine change: decided by the deterministic gates with a single reviewer, no Council session required._');
  if (run.council?.dissent) o.push(`\nDissent: ${run.council.dissent}`);
  o.push('');

  o.push('## 10. Risks, limits and next actions');
  o.push('');
  o.push((run.risks.length ? run.risks.map((r) => `- ${r}`).join('\n') : '- no additional risk recorded'));
  o.push('');
  o.push((run.nextActions.length ? run.nextActions.map((r) => `- ${r}`).join('\n') : '- nothing pending'));
  o.push('');
  o.push('---');
  o.push('');
  o.push(`Deterministic renderer. Raw data: \`runs/${run.runId}/run.json\`. Secrets are redacted before writing; this report never contains a credential value.`);
  o.push('');
  return o.join('\n');
}

export function renderPortfolio(runs) {
  const o = ['# Publication portfolio report', '', `Generated ${new Date().toISOString().slice(0, 10)} over ${runs.length} registered project(s).`, ''];
  o.push('| Project | Branch | Result | Commits | Pushed | Blockers |');
  o.push('|---|---|---|---|---|---|');
  for (const r of runs) {
    o.push(`| ${s(r.repo?.name ?? r.project)} | ${s(r.repo?.branch)} | **${r.result}** | ${r.commits?.length ?? 0} | ${r.push?.ok ? 'yes' : 'no'} | ${s((r.blockers ?? []).slice(0, 2).join('; ').slice(0, 120))} |`);
  }
  o.push('');
  const blocked = runs.filter((r) => r.result === 'BLOCKED' || r.result === 'FAILED');
  o.push('## Blocked or failed');
  o.push('');
  o.push(blocked.length
    ? blocked.map((r) => `- **${r.repo?.name ?? r.project}** — ${r.blockers?.[0] ?? r.error ?? 'see report'}`).join('\n')
    : '_none_');
  o.push('');
  o.push('## Notes');
  o.push('');
  o.push('- Repositories are processed sequentially; one failure never stops the others.');
  o.push('- Authorization for one repository is not authorization for the whole portfolio: this report lists exactly what was published.');
  o.push('- The central agent configuration repository and local-only repositories are never published by this skill.');
  o.push('');
  return o.join('\n');
}

export { redact };
