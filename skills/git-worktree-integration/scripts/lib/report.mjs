// Markdown renderers. Pure functions: they take data and return text, never read or write state.
const cell = (value) => String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

const table = (headers, rows) => {
  const head = `| ${headers.map(cell).join(' | ')} |`;
  const sep = `| ${headers.map(() => '---').join(' | ')} |`;
  const body = rows.map((r) => `| ${r.map(cell).join(' | ')} |`);
  return [head, sep, ...body].join('\n');
};

const bullet = (items, empty = 'none') => (items.length ? items.map((i) => `- ${i}`).join('\n') : `- ${empty}`);

const tri = (value) => (value === true ? 'yes' : value === false ? 'no' : 'unknown');

export function renderCandidates(rows) {
  if (!rows.length) return '_no local branches_';
  return table(
    ['Branch', 'Head', 'Ahead', 'Behind', 'State', 'Reason'],
    rows.map((r) => [r.name, r.head, r.ahead ?? '?', r.behind ?? '?', r.status, r.reason]),
  );
}

export function renderConflicts({ textual, semantic, overlaps }) {
  const parts = [];
  const pairs = (textual ?? []).filter((p) => !p.clean);
  parts.push(`### Textual conflicts\n\n${pairs.length
    ? bullet(pairs.map((p) => `${p.a} <-> ${p.b}: ${p.paths.length} conflicted path(s) - ${p.paths.slice(0, 8).join(', ')}`))
    : '- none detected by `git merge-tree`'}`);
  parts.push(`### Semantic conflicts\n\n${(semantic ?? []).length
    ? bullet(semantic.map((f) => `**${f.severity}** / ${f.confidence} \`${f.kind}\` (${f.branches.join(' <-> ')}): ${f.evidence} | files: ${f.files.join(', ') || 'n/a'} | remedy: ${f.remedy}`))
    : '- none detected by the semantic detectors'}`);
  parts.push(`### Files both sides touch\n\n${(overlaps ?? []).length
    ? bullet(overlaps.map((o) => `${o.path} (${o.branches.join(', ')})`))
    : '- none'}`);
  return parts.join('\n\n');
}

export function renderIntegrationReport(run) {
  const lines = [];
  lines.push(`# Integration report - ${run.repo}`);
  lines.push('');
  lines.push(table(['Field', 'Value'], [
    ['Run', run.id],
    ['Mode', run.mode],
    ['Result', run.result],
    ['Target branch', run.target],
    ['Repository', run.repoPath],
    ['Started', run.startedAt],
    ['Finished', run.finishedAt ?? 'in progress'],
  ]));
  lines.push('');
  lines.push('## Candidate branches');
  lines.push('');
  lines.push(renderCandidates(run.candidates ?? []));
  if (run.integration) {
    lines.push('');
    lines.push('## Integration worktree');
    lines.push('');
    lines.push(table(['Field', 'Value'], [
      ['Branch', run.integration.branch ?? 'not created'],
      ['Path', run.integration.path ?? 'not created'],
      ['Base', run.integration.base ?? run.target],
      ['Head', run.integration.head ?? '-'],
      ['Pristine after run', tri(run.integration.clean)],
    ]));
  }
  if (run.merged?.length) {
    lines.push('');
    lines.push('## Merged branches');
    lines.push('');
    lines.push(table(['Order', 'Branch', 'Result', 'Commit', 'Note'], run.merged.map((m, i) => [
      i + 1,
      m.branch,
      m.ok ? 'merged' : 'conflict',
      m.sha ?? '-',
      m.error ?? (m.conflicted?.length ? `${m.conflicted.length} conflicted path(s)` : ''),
    ])));
  }
  if (run.skipped?.length) {
    lines.push('');
    lines.push('## Skipped branches');
    lines.push('');
    lines.push(bullet(run.skipped.map((s) => `${s.branch}: ${s.reason}`)));
  }
  lines.push('');
  lines.push('## Conflict analysis');
  lines.push('');
  lines.push(renderConflicts(run.conflicts ?? {}));
  lines.push('');
  lines.push('## Quality gates');
  lines.push('');
  lines.push(run.gates?.length
    ? table(['Gate', 'Command', 'Status', 'Evidence'], run.gates.map((g) => [g.name, g.command ?? '-', g.status, g.evidence ?? '']))
    : '_no gates were run_');
  if (run.notes?.length) {
    lines.push('');
    lines.push('## Notes and open points');
    lines.push('');
    lines.push(bullet(run.notes));
  }
  lines.push('');
  lines.push('## What this run did not do');
  lines.push('');
  lines.push(bullet([
    'No push, publish, deploy, tag or release.',
    'No change to any branch other than the created integration branch.',
    'No removal of branches, worktrees or directories.',
    "No modification of another agent's or the user's working tree.",
  ]));
  return `${lines.join('\n')}\n`;
}

export function renderPortfolioReport({ id, startedAt, repositories, notes = [] }) {
  const lines = [];
  lines.push(`# Portfolio integration report - ${id}`);
  lines.push('');
  lines.push(`Started ${startedAt}. ${repositories.length} repository(ies) inspected.`);
  lines.push('');
  lines.push(table(['Repository', 'Target', 'Result', 'Candidates', 'Merged', 'Integration branch', 'Gates'], repositories.map((r) => [
    r.repo,
    r.target ?? '-',
    r.result,
    `${(r.candidates ?? []).filter((c) => c.status === 'eligible').length} eligible`,
    (r.merged ?? []).filter((m) => m.ok).length,
    r.integration?.branch ?? '-',
    (r.gates ?? []).map((g) => `${g.name}:${g.status}`).join(' ') || '-',
  ])));
  if (notes.length) {
    lines.push('');
    lines.push('## Notes');
    lines.push('');
    lines.push(bullet(notes));
  }
  lines.push('');
  lines.push('Repositories are processed independently: one failing repository does not stop the others, and no repository is pushed.');
  return `${lines.join('\n')}\n`;
}

export function renderCleanupPlan({ repo, target, recommendations }) {
  const lines = [];
  lines.push(`# Cleanup plan - ${repo}`);
  lines.push('');
  lines.push(`Target branch: \`${target}\`. This is a **plan**, not an execution: nothing was removed, pruned or deleted.`);
  lines.push('');
  lines.push(recommendations.length
    ? table(['Kind', 'Object', 'Action', 'Safe', 'Reason', 'Command'], recommendations.map((r) => [
      r.kind, r.target, r.action, r.safe ? 'yes' : 'no', r.reason, r.command ? `\`${r.command}\`` : '-',
    ]))
    : '_nothing to clean up_');
  lines.push('');
  lines.push('Every removal candidate must be re-checked by a human or an explicitly authorised skill before it is executed.');
  return `${lines.join('\n')}\n`;
}

export function renderVerification({ repo, target, integration, gates, result, notes = [] }) {
  const lines = [];
  lines.push(`# Verification - ${repo}`);
  lines.push('');
  lines.push(table(['Field', 'Value'], [
    ['Result', result],
    ['Target', target],
    ['Integration branch', integration?.branch ?? '-'],
    ['Worktree', integration?.path ?? '-'],
    ['Head', integration?.head ?? '-'],
    ['Pristine', tri(integration?.clean)],
  ]));
  lines.push('');
  lines.push('## Gates');
  lines.push('');
  lines.push(gates?.length
    ? table(['Gate', 'Command', 'Status', 'Evidence'], gates.map((g) => [g.name, g.command ?? '-', g.status, g.evidence ?? '']))
    : '_no gates were run: the commands could not be determined_');
  if (notes.length) {
    lines.push('');
    lines.push('## Notes');
    lines.push('');
    lines.push(bullet(notes));
  }
  return `${lines.join('\n')}\n`;
}

export function renderPromotion({ repo, branch, target, worktree, before, after, cleanAfter, result, reason = null }) {
  const lines = [];
  lines.push(`# Promotion - ${repo}`);
  lines.push('');
  lines.push(table(['Field', 'Value'], [
    ['Result', result],
    ['Integration branch', branch],
    ['Target branch', target],
    ['Target worktree', worktree ?? '-'],
    ['Target head before', before ?? '-'],
    ['Target head after', after ?? '-'],
    ['Target worktree clean after', tri(cleanAfter)],
  ]));
  if (reason) {
    lines.push('');
    lines.push(`Refused: ${reason}`);
  }
  lines.push('');
  lines.push('Only a fast-forward merge was attempted. A non-fast-forward situation is reported, never forced.');
  return `${lines.join('\n')}\n`;
}

export function renderStatus({ repo, branch, target, head, worktrees, candidates, runs }) {
  const lines = [];
  lines.push(`# Status - ${repo}`);
  lines.push('');
  lines.push(table(['Field', 'Value'], [
    ['Current branch', branch ?? 'detached'],
    ['Head', head],
    ['Integration target', target ?? 'not determined'],
  ]));
  lines.push('');
  lines.push('## Worktrees');
  lines.push('');
  lines.push(worktrees.length
    ? table(['Path', 'Branch', 'Head', 'Locked', 'Prunable'], worktrees.map((w) => [
      w.path, w.branch ?? 'detached', w.head ?? '-', w.locked ?? 'no', w.prunable ? 'yes' : 'no',
    ]))
    : '_none_');
  lines.push('');
  lines.push('## Candidates');
  lines.push('');
  lines.push(renderCandidates(candidates));
  lines.push('');
  lines.push('## Recent runs');
  lines.push('');
  lines.push(runs.length
    ? table(['Run', 'Mode', 'Result', 'Integration', 'Merged', 'Recorded'], runs.map((r) => [
      r.id, r.mode, r.result, r.integration ?? '-', r.merged, r.recordedAt,
    ]))
    : '_no runs recorded for this repository_');
  return `${lines.join('\n')}\n`;
}
