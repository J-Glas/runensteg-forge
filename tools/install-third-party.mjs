#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// install-third-party.mjs — fetch referenced third-party skills from upstream.
//
//   node tools/install-third-party.mjs [--manifest third-party.json]
//                                      [--only name1,name2]
//                                      [--target <dir> --yes]
//
// Default is a dry run: it prints the install plan and touches neither the
// network nor the filesystem. Actual installation requires BOTH an explicit
// --target directory and --yes. Skills are grouped by upstream+commit so
// each repository is cloned once (blobless, sparse) and the pinned commit
// is checked out; only the skill directories named in the manifest are
// copied into <target>/<skill-name>/.

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Build the install plan from manifest entries. Pure; no I/O. */
export function planInstall(entries, only = null) {
  const selected = entries.filter((e) => !only || only.includes(e.name));
  const groups = new Map();
  for (const e of selected) {
    if (!e.upstream || !e.commit || !e.path) {
      throw new Error(`manifest entry ${e.name} is missing upstream/commit/path`);
    }
    const key = `${e.upstream}@${e.commit}`;
    if (!groups.has(key)) groups.set(key, { upstream: e.upstream, commit: e.commit, skills: [] });
    // path points at the SKILL.md; the skill directory is its parent,
    // except for single-skill repos where SKILL.md sits at the root.
    const dir = dirname(e.path) === '.' ? '.' : dirname(e.path);
    groups.get(key).skills.push({ name: e.name, dir, license: e.license ?? 'see upstream' });
  }
  return [...groups.values()];
}

export function formatPlan(plan, target) {
  const lines = [`install plan (${plan.reduce((n, g) => n + g.skills.length, 0)} skills, ${plan.length} upstreams) -> ${target}`];
  for (const g of plan) {
    lines.push(`  ${g.upstream} @ ${g.commit.slice(0, 12)}`);
    for (const s of g.skills) lines.push(`    - ${s.name} (${s.dir}, ${s.license})`);
  }
  return lines.join('\n');
}

function installGroup(group, target) {
  const tmp = mkdtempSync(join(tmpdir(), 'skill-install-'));
  try {
    const url = `https://github.com/${group.upstream}.git`;
    execFileSync('git', ['clone', '--filter=blob:none', '--no-checkout', '--quiet', url, tmp], { stdio: 'inherit' });
    const dirs = [...new Set(group.skills.map((s) => s.dir))];
    if (!dirs.includes('.')) {
      execFileSync('git', ['-C', tmp, 'sparse-checkout', 'set', ...dirs], { stdio: 'inherit' });
    }
    execFileSync('git', ['-C', tmp, 'checkout', '--quiet', group.commit], { stdio: 'inherit' });

    // AV-18: find the upstream repo-root license/NOTICE once, so every copied
    // subtree carries the applicable notice even when the subtree itself has
    // none. Missing is not fatal (some repos license only in README), but it is
    // reported so the omission is visible, not silent.
    const rootNotices = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'NOTICE', 'NOTICE.md', 'COPYING']
      .map((f) => join(tmp, f)).filter((p) => existsSync(p));

    for (const s of group.skills) {
      const src = s.dir === '.' ? tmp : join(tmp, s.dir);
      // AV-18: fail loud if the pinned path is absent at this commit, instead
      // of silently installing nothing (an entry pointing at a moved/renamed
      // path must be fixed, not skipped).
      if (!existsSync(src)) {
        throw new Error(`third-party path absent at ${group.upstream}@${group.commit}: ${s.dir} (for skill "${s.name}"). Fix the manifest path or pin.`);
      }
      const dest = join(target, s.name);
      mkdirSync(dest, { recursive: true });
      cpSync(src, dest, {
        recursive: true,
        filter: (p) => !p.split('/').includes('.git'),
      });
      // Copy repo-level notices when the subtree lacks its own license file.
      const subtreeHasLicense = existsSync(join(dest, 'LICENSE')) || existsSync(join(dest, 'LICENSE.md'));
      if (!subtreeHasLicense) {
        for (const n of rootNotices) cpSync(n, join(dest, `UPSTREAM-${n.split('/').pop()}`));
      }
      if (rootNotices.length === 0 && !subtreeHasLicense) {
        console.warn(`  warning: no license/NOTICE found for ${s.name} at the pin; record provenance manually`);
      }
      console.log(`installed ${s.name} -> ${dest}`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function main(argv) {
  const arg = (flag) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : null;
  };
  const manifestPath = resolve(arg('--manifest') ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'third-party.json'));
  const only = arg('--only')?.split(',').map((s) => s.trim()).filter(Boolean) ?? null;
  const target = arg('--target');
  const yes = argv.includes('--yes');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const plan = planInstall(manifest.skills ?? [], only);
  if (!target || !yes) {
    console.log(formatPlan(plan, target ?? '<no --target given>'));
    console.log('\ndry run: nothing fetched. Re-run with --target <dir> --yes to install.');
    return;
  }
  const targetDir = resolve(target);
  mkdirSync(targetDir, { recursive: true });
  for (const group of plan) installGroup(group, targetDir);
  console.log(`done: ${plan.reduce((n, g) => n + g.skills.length, 0)} skills in ${targetDir}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
