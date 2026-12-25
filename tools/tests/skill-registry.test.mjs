// SPDX-License-Identifier: MIT
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { inventory, frontmatter } from '../skill-registry.mjs';

// fileURLToPath (not .pathname): on Windows `.pathname` yields `/D:/a/...`,
// which node then mis-resolves as `D:\D:\a\...` (MODULE_NOT_FOUND). This
// produces the correct native path on every platform.
const TOOL = fileURLToPath(new URL('../skill-registry.mjs', import.meta.url));

function fixture(skills) {
  const root = mkdtempSync(join(tmpdir(), 'skill-registry-'));
  const skillsDir = join(root, 'skills');
  for (const [name, body] of Object.entries(skills)) {
    mkdirSync(join(skillsDir, name), { recursive: true });
    writeFileSync(join(skillsDir, name, 'SKILL.md'), body);
  }
  return { root, skillsDir, out: join(root, 'skills.registry.json') };
}

const skill = (name, desc = 'Does a thing.') =>
  `---\nname: ${name}\ndescription: ${desc}\n---\n\n# ${name}\n`;

test('frontmatter parses name, description, invocation flag', () => {
  const fm = frontmatter('---\nname: a\ndescription: b\ndisable-model-invocation: true\n---\n');
  assert.deepEqual(fm, { name: 'a', description: 'b', modelInvocationDisabled: true });
  assert.equal(frontmatter('no frontmatter'), null);
});

test('unclassified skills are reported, never guessed', (t) => {
  const f = fixture({ alpha: skill('alpha') });
  t.after(() => rmSync(f.root, { recursive: true, force: true }));
  const { problems, unclassified } = inventory({ root: f.skillsDir, out: f.out, config: { explicit: {}, prefixes: [] } });
  assert.deepEqual(unclassified, ['alpha']);
  assert.ok(problems.some((p) => p.startsWith('unclassified')));
});

test('explicit and prefix classification apply; registry class wins', (t) => {
  const f = fixture({ alpha: skill('alpha'), 'dom-beta': skill('dom-beta') });
  t.after(() => rmSync(f.root, { recursive: true, force: true }));
  writeFileSync(f.out, JSON.stringify({ skills: { alpha: { class: 'DEPRECATED' } } }));
  const { skills, problems } = inventory({
    root: f.skillsDir, out: f.out,
    config: { explicit: { alpha: 'GLOBAL_OPTIONAL_SKILL' }, prefixes: [[/^dom-/, 'MANUAL_ONLY_WORKFLOW']] },
  });
  assert.equal(skills.alpha.class, 'DEPRECATED');
  assert.equal(skills['dom-beta'].class, 'MANUAL_ONLY_WORKFLOW');
  assert.equal(problems.filter((p) => p.includes('unclassified')).length, 0);
});

test('content drift against the written registry is detected', (t) => {
  const f = fixture({ alpha: skill('alpha') });
  t.after(() => rmSync(f.root, { recursive: true, force: true }));
  const config = join(f.root, 'config.json');
  writeFileSync(config, JSON.stringify({ explicit: { alpha: 'GLOBAL_OPTIONAL_SKILL' } }));
  const run = (args) => execFileSync(process.execPath, [TOOL, '--root', f.skillsDir, '--out', f.out, '--config', config, ...args], { encoding: 'utf8' });
  run(['--write']);
  run(['--check']); // clean: exit 0
  writeFileSync(join(f.skillsDir, 'alpha', 'SKILL.md'), skill('alpha', 'Changed description.'));
  assert.throws(() => run(['--check']), (e) => /drifted/.test(e.stdout));
  run(['--write']); // deliberate re-baseline
  run(['--check']);
});

test('missing SKILL.md and name mismatch are problems', (t) => {
  const f = fixture({ alpha: skill('other-name') });
  t.after(() => rmSync(f.root, { recursive: true, force: true }));
  mkdirSync(join(f.skillsDir, 'empty'), { recursive: true });
  const { problems } = inventory({ root: f.skillsDir, out: f.out, config: { explicit: {}, prefixes: [] } });
  assert.ok(problems.some((p) => p.includes('frontmatter name is "other-name"')));
  assert.ok(problems.some((p) => p.includes('empty: SKILL.md missing')));
});
