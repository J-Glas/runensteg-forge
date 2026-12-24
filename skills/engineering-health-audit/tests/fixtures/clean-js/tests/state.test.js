import { test, expect } from 'vitest';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readState, writeState } from '../src/state.js';

test('writes only allowed keys', async () => {
  const root = await mkdtemp(join(tmpdir(), 'eha-'));
  const written = await writeState(root, { theme: 'dark', ignored: 'x' });
  expect(written).toEqual({ theme: 'dark' });
  const onDisk = JSON.parse(await readFile(join(root, 'state.json'), 'utf8'));
  expect(onDisk.theme).toBe('dark');
});

test('returns empty state for a missing file', async () => {
  const root = await mkdtemp(join(tmpdir(), 'eha-'));
  expect(await readState(root)).toEqual({});
});
