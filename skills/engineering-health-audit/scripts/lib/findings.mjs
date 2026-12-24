// Finding schema, stable identifiers, deduplication and trend state.
import { sha, SEVERITY_ORDER, bySeverity, clip } from './util.mjs';

export const CATEGORIES = {
  security: 'SEC',
  stability: 'STA',
  quality: 'QUA',
  performance: 'PER',
  architecture: 'ARC',
  testing: 'TES',
  'supply-chain': 'SUP',
};

export const MODE_CATEGORIES = {
  quick: ['security', 'quality', 'stability', 'testing', 'supply-chain'],
  standard: ['security', 'quality', 'stability', 'performance', 'architecture', 'testing', 'supply-chain'],
  deep: ['security', 'quality', 'stability', 'performance', 'architecture', 'testing', 'supply-chain'],
  security: ['security', 'supply-chain'],
  stability: ['stability'],
  quality: ['quality', 'architecture'],
  performance: ['performance'],
  architecture: ['architecture'],
  release: ['security', 'quality', 'stability', 'testing', 'supply-chain'],
};

export const SEVERITIES = ['critical', 'high', 'medium', 'low', 'info'];
export const CONFIDENCES = ['confirmed', 'suspected', 'false-positive'];

/**
 * Stable identity: survives line shifts and re-ordering. Derived from project,
 * rule, file and the redacted evidence fragment — never from a counter.
 */
export function findingId(project, f) {
  const anchor = f.key || `${f.rule}|${f.file}|${(f.evidence ?? '').slice(0, 80)}`;
  const cat = CATEGORIES[f.category] ?? 'GEN';
  return `EHA-${cat}-${sha(`${project}|${f.rule}|${f.file}|${anchor}`, 8)}`;
}

export function normalizeFinding(project, f, source = 'builtin') {
  const out = {
    id: null,
    project,
    category: f.category ?? 'quality',
    rule: f.rule ?? 'unknown',
    severity: SEVERITIES.includes(f.severity) ? f.severity : 'medium',
    confidence: CONFIDENCES.includes(f.confidence) ? f.confidence : 'suspected',
    title: clip(f.title ?? f.rule ?? 'finding', 200),
    file: (f.file ?? '').replace(/\\/g, '/'),
    line: Number.isFinite(f.line) ? f.line : 1,
    framework: f.framework ?? '',
    cwe: f.cwe ?? null,
    explanation: clip(f.explanation ?? '', 800),
    rootCause: clip(f.rootCause ?? '', 400),
    impact: clip(f.impact ?? '', 400),
    evidence: clip(f.evidence ?? '', 400),
    reproduce: clip(f.reproduce ?? '', 400),
    remediation: clip(f.remediation ?? '', 500),
    effort: ['S', 'M', 'L'].includes(f.effort) ? f.effort : undefined,
    regressionRisk: ['low', 'medium', 'high'].includes(f.regressionRisk) ? f.regressionRisk : undefined,
    verification: clip(f.verification ?? '', 300),
    status: f.status ?? 'open',
    source: f.source ?? source,
    firstSeen: f.firstSeen ?? null,
    lastSeen: f.lastSeen ?? null,
    mode: f.mode ?? null,
  };
  out.id = f.id && /^EHA-[A-Z]{3}-[0-9a-f]{8}$/.test(f.id) ? f.id : findingId(project, out);
  return out;
}

/** Deduplicate on the observable identity, keeping the highest severity. */
export function dedupe(findings) {
  const map = new Map();
  for (const f of findings) {
    const key = `${f.id}`;
    const prev = map.get(key);
    if (!prev) { map.set(key, f); continue; }
    if ((SEVERITY_ORDER[f.severity] ?? 9) < (SEVERITY_ORDER[prev.severity] ?? 9)) {
      map.set(key, { ...f, firstSeen: prev.firstSeen ?? f.firstSeen });
    } else if (!prev.evidence && f.evidence) {
      map.set(key, { ...prev, evidence: f.evidence });
    }
  }
  return [...map.values()].sort(bySeverity);
}

/**
 * Merge this run against the previous run of the same project: new / recurring,
 * and which previously open findings disappeared (candidate fixes).
 */
export function diffRuns(project, current, previous, runId) {
  const prevById = new Map((previous?.findings ?? []).map((f) => [f.id, f]));
  const seen = new Set();
  const merged = current.map((f) => {
    const prev = prevById.get(f.id);
    seen.add(f.id);
    return {
      ...f,
      firstSeen: prev?.firstSeen ?? runId,
      lastSeen: runId,
      state: prev ? 'recurring' : 'new',
    };
  });
  const resolved = [];
  for (const f of previous?.findings ?? []) {
    if (seen.has(f.id)) continue;
    if (['open', 'suspected'].includes(f.status) || f.state === 'new' || f.state === 'recurring') {
      resolved.push({ ...f, state: 'resolved', resolvedIn: runId });
    }
  }
  return { findings: merged, resolved };
}

export function countsBy(findings, field) {
  const out = {};
  for (const f of findings) out[f[field]] = (out[f[field]] ?? 0) + 1;
  return out;
}

export function summarize(findings) {
  const open = findings.filter((f) => !['fixed', 'false-positive'].includes(f.status));
  const bySeverity = {};
  for (const s of SEVERITIES) bySeverity[s] = 0;
  for (const f of open) bySeverity[f.severity] = (bySeverity[f.severity] ?? 0) + 1;
  return {
    total: findings.length,
    open: open.length,
    bySeverity,
    byCategory: countsBy(open, 'category'),
    byConfidence: countsBy(open, 'confidence'),
    bySource: countsBy(open, 'source'),
    confirmed: open.filter((f) => f.confidence === 'confirmed').length,
    suspected: open.filter((f) => f.confidence === 'suspected').length,
  };
}

export function filterByMode(findings, mode) {
  const cats = MODE_CATEGORIES[mode] ?? MODE_CATEGORIES.standard;
  return findings.filter((f) => cats.includes(f.category));
}
