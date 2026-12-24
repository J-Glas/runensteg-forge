// SPDX-License-Identifier: MIT
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { planInstall, formatPlan } from '../install-third-party.mjs';

const ENTRIES = [
  { name: 'a-skill', upstream: 'org/repo', commit: 'abc123abc123', path: 'skills/a-skill/SKILL.md', license: 'MIT' },
  { name: 'b-skill', upstream: 'org/repo', commit: 'abc123abc123', path: 'skills/b-skill/SKILL.md', license: 'MIT' },
  { name: 'root-skill', upstream: 'org/single', commit: 'def456def456', path: 'SKILL.md', license: 'Apache-2.0' },
];

test('planInstall groups by upstream+commit and derives skill dirs', () => {
  const plan = planInstall(ENTRIES);
  assert.equal(plan.length, 2);
  assert.equal(plan[0].skills.length, 2);
  assert.equal(plan[0].skills[0].dir, 'skills/a-skill');
  assert.equal(plan[1].skills[0].dir, '.');
});

test('planInstall --only filter', () => {
  const plan = planInstall(ENTRIES, ['root-skill']);
  assert.equal(plan.length, 1);
  assert.equal(plan[0].skills[0].name, 'root-skill');
});

test('planInstall rejects unpinned entries', () => {
  assert.throws(() => planInstall([{ name: 'x', upstream: 'o/r', path: 'SKILL.md' }]), /missing upstream\/commit\/path/);
});

test('formatPlan lists skills and licenses', () => {
  const text = formatPlan(planInstall(ENTRIES), '/tmp/target');
  assert.match(text, /3 skills, 2 upstreams/);
  assert.match(text, /a-skill \(skills\/a-skill, MIT\)/);
});

test('CLI defaults to dry run without network or writes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'manifest-'));
  const manifest = join(dir, 'third-party.json');
  writeFileSync(manifest, JSON.stringify({ skills: ENTRIES }));
  const out = execFileSync('node', ['tools/install-third-party.mjs', '--manifest', manifest], { encoding: 'utf8' });
  assert.match(out, /dry run: nothing fetched/);
});
