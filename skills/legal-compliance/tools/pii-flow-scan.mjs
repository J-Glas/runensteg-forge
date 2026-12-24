#!/usr/bin/env node
// pii-flow-scan.mjs — static data-flow surface scan for privacy reviews.
//
// Usage:
//   node pii-flow-scan.mjs --dir <projectRoot> [--json] [--ext .ts,.tsx,.js,.mjs,.json] [--ignore node_modules,dist]
//
// Finds, offline and read-only:
//   endpoints    outbound URLs + fetch/axios/http calls (possible third-party receivers)
//   storage      browser storage / cookie / file persistence keys
//   telemetry    analytics/SDK markers and scheduled alarms
//   ai           AI provider markers
//   logs         log statements that may carry request/response content
//   pii          field names suggesting personal data (email, name, grade, matrikel, token, ...)
//
// Output is a POINTER list for the human/agent review, not a verdict. A URL in
// code is not proof of an outbound call; a log statement is not proof of PII.

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, relative, extname } from 'node:path';

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : def;
}
const ROOT = resolve(arg('dir', process.cwd()));
const EXT = new Set(arg('ext', '.ts,.tsx,.js,.jsx,.mjs,.cjs,.json,.css,.html').split(',').map((s) => s.trim()));
const IGNORE = new Set(arg('ignore', 'node_modules,.git,dist,dist-store,build,.next,out,coverage,artifacts,data').split(',').map((s) => s.trim()));

const RULES = [
  { cat: 'endpoint', re: /https?:\/\/(?!127\.0\.0\.1|localhost)[a-zA-Z0-9.*_-]+/g },
  { cat: 'network-call', re: /\b(fetch|axios\.(get|post|put|delete)|XMLHttpRequest|net\.request|https?\.request)\s*\(/g },
  { cat: 'storage', re: /\b(chrome\.storage\.(local|sync|session)|localStorage|sessionStorage|indexedDB|document\.cookie|createObjectStore)\b/g },
  { cat: 'telemetry', re: /\b(sentry|posthog|mixpanel|amplitude|segment|gtag|googletagmanager|google-analytics|bugsnag|datadog|crashlytics)\b/gi },
  { cat: 'ai', re: /\b(openai|anthropic|claude|mistral|gemini|deepseek|dashscope|aliyuncs|openrouter|ollama|groq|perplexity)\b/gi },
  { cat: 'logs', re: /\b(console\.(log|info|warn|error)|logger\.(info|warn|error|debug))\s*\(/g },
  { cat: 'pii', re: /\b(matrikel|matriculation|email|eMail|firstName|lastName|fullName|birthDate|grade|grades|note\b|points|token|cookie|password|secret|apiKey|author|lecturer|participant)\b/g },
];

function files(dir, out) {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (IGNORE.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) files(p, out);
    else if (EXT.has(extname(e.name))) out.push(p);
  }
  return out;
}

const findings = [];
for (const file of files(ROOT, [])) {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch { continue; }
  if (text.length > 2_000_000) continue;
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const rule of RULES) {
      rule.re.lastIndex = 0;
      const m = rule.re.exec(line);
      if (!m) continue;
      findings.push({
        cat: rule.cat,
        file: relative(ROOT, file).replace(/\\/g, '/'),
        line: i + 1,
        match: m[0].slice(0, 120),
        snippet: line.trim().slice(0, 200),
      });
    }
  });
}

const summary = {};
for (const f of findings) summary[f.cat] = (summary[f.cat] || 0) + 1;

if (process.argv.includes('--json')) {
  process.stdout.write(JSON.stringify({ root: ROOT, summary, findings }, null, 2) + '\n');
} else {
  console.log(`pii-flow-scan: ${ROOT}`);
  for (const [k, v] of Object.entries(summary).sort()) console.log(`  ${k.padEnd(14)} ${v}`);
  const group = (cat) => findings.filter((f) => f.cat === cat);
  const uniq = (cat, key) => [...new Set(group(cat).map((f) => f[key]))].sort();
  console.log(`\nEndpoints (${group('endpoint').length} hits, ${uniq('endpoint', 'match').length} unique):`);
  for (const u of uniq('endpoint', 'match')) console.log(`  ${u}`);
  console.log(`\nTelemetry markers: ${uniq('telemetry', 'match').join(', ') || 'none'}`);
  console.log(`AI provider markers: ${uniq('ai', 'match').join(', ') || 'none'}`);
  console.log('\nReview: for each endpoint decide purpose, receiver, personal data, transfer basis.');
  console.log('A hit is a pointer, not a verdict — confirm with code reading and a runtime check.');
}
