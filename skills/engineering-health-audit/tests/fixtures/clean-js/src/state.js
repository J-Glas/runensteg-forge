import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const ALLOWED_KEYS = new Set(['theme', 'density']);

export async function readState(root) {
  try {
    const raw = await readFile(join(root, 'state.json'), 'utf8');
    return JSON.parse(raw);
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
}

export async function writeState(root, next) {
  const safe = Object.fromEntries(Object.entries(next).filter(([k]) => ALLOWED_KEYS.has(k)));
  const target = join(root, 'state.json');
  const temp = `${target}.tmp-${process.pid}`;
  await writeFile(temp, JSON.stringify(safe, null, 2), 'utf8');
  await rename(temp, target);
  return safe;
}

export async function fetchWithTimeout(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    return response.status;
  } finally {
    clearTimeout(timer);
  }
}
