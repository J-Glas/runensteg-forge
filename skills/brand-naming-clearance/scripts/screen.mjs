// R-NAME-02 Stage 2: deterministic linguistic/branding/collision screening.
// Input: scripts/candidates.mjs (default) or CANDIDATES_FILE=scripts/candidates-batch2.mjs → Output: data/stage2.json
import { mkdirSync, writeFileSync } from "node:fs";
import { normalize, jaroWinkler, colognePhonetics, doubleMetaphonePrimary } from "./lib/similarity.mjs";

const mod = await import(process.env.CANDIDATES_FILE ?? "./candidates.mjs");
const { CANDIDATES, KNOWN_TAKEN } = mod;
const BATCH = process.env.CANDIDATES_FILE ? "batch2" : "batch1";

const TS = new Date().toISOString();
const HARD = (rule) => ({ verdict: "DISCARD", rule });
const WARN = (rule) => ({ verdict: "KEEP", warn: rule });

// Forbidden third-party substrings (illustrative list, Mission §7) — substring, not equality.
const FORBIDDEN_SUB = [
  "moodle", "gemini", "copilot", "chatgpt", "openai", "claude", "anthropic", "notion",
  "obsidian", "anki", "google", "microsoft", "apple", "todoist", "ticktick", "things3",
  "superhuman", "studo", "uninow", "slack", "discord", "figma", "linear", "miro", "npm",
];
// Banned generic-tech suffix/prefix patterns (Mission §6): word+AI, word+GPT, word+Hub, ...
const BANNED_COMPOUND = /^(study|task|note|learn|mind|brain|know|smart|cloud|flow|sync|hub|pro|data|desk|work|time|book)(ai|gpt|hub|flow|sync|pro|smart|cloud)$/;

// Negative/offensive substring screen (DE/EN) — coarse, only obvious cases.
const NEGATIVE_SUB = ["ars", "anal", "pedo", "porn", "sex", "nazi", "fick", "crap", "dumb", "kill", "scat", "fart", "shit", "piss", "rape", "migrae"];

function screenOne(c) {
  const name = c.name;
  const s = normalize(name);
  const issues = [];
  const warns = [];

  if (name.toLowerCase() !== s) issues.push(HARD("non-ascii-or-punct: normalized form differs"));
  if (!/^[a-z]+$/.test(s)) issues.push(HARD("not pure a-z"));
  if (s.length < 4) issues.push(HARD("too-short: <4 letters (exception only with strong evidence)"));
  if (s.length > 10) issues.push(WARN("length>10: needs demonstrably stronger candidate (mission exception rule)"));
  if (BANNED_COMPOUND.test(s)) issues.push(HARD("banned-compound-pattern"));
  for (const f of FORBIDDEN_SUB) if (s.includes(f)) issues.push(HARD(`forbidden-substring:${f}`));
  for (const n of NEGATIVE_SUB) if (s.includes(n)) issues.push(HARD(`negative-substring:${n}`));

  // Known-taken equality + strong phonetic proximity (Cologne Phonetics).
  for (const k of KNOWN_TAKEN) {
    if (s === k) issues.push(HARD(`known-taken:${k}`));
    else if (k.length >= 4 && s.length >= 4 && colognePhonetics(s) === colognePhonetics(k) && jaroWinkler(s, k) > 0.86)
      warns.push(WARN(`phonetic-near-known:${k}`));
    else if (s.length >= 5 && jaroWinkler(s, k) > 0.9) warns.push(WARN(`string-near-known:${k}`));
  }

  // Pronounceability heuristics (coarse): vowel ratio, triple consonants, awkward clusters.
  const vowels = (s.match(/[aeiou]/g) || []).length;
  if (vowels === 0) issues.push(HARD("no-vowels"));
  if (/[bcdfghjklmnpqrstvwxz]{3,}/.test(s) && !/^(sch|str|spl|scr)/.test(s)) warns.push(WARN("triple-consonant-cluster"));
  if (/q(?![u])/.test(s)) warns.push(WARN("q-without-u"));
  if (/[bcdfghjklmnpqrstvwxz]{4}/.test(s)) issues.push(HARD("4-consonant-run"));
  // German/English joint pronunciability warnings
  if (/^(th|ph)/.test(s)) warns.push(WARN("th/ph-initial: EN/DE divergence"));
  if (/j/.test(s)) warns.push(WARN("letter-j: DE y vs EN dsh divergence"));
  if (/w/.test(s) && /v/.test(s)) warns.push(WARN("v-and-w-mix: DE/EN phoneme swap"));
  if (/y/.test(s)) warns.push(WARN("letter-y: vowel/consonant ambiguity"));
  if (/[aeiou]{3,}/.test(s)) warns.push(WARN("3-vowel-run"));

  // Silly/homophone guards (coarse)
  const HOMO = { eng: /engram|engra/, };
  if (/gram$/.test(s) && s !== "engram") warns.push(WARN("-gram-suffix: telegram-ecosystem feel"));

  // Internal pool near-duplicates (same Cologne code + high JW) — keep both but flag pairs.
  return { ...c, norm: s, issues, warns, screenedAt: TS };
}

const pool = [];
const seen = new Map();
let dupCount = 0;
for (const c of CANDIDATES) {
  const s = normalize(c.name);
  if (seen.has(s)) { dupCount++; console.log(`DUPLICATE dropped: ${c.name} (== ${seen.get(s)})`); continue; }
  seen.set(s, c.name);
  pool.push(screenOne(c));
}

// Pool-internal similarity pairs (for later manual adjudication).
const pairs = [];
for (let i = 0; i < pool.length; i++) {
  for (let j = i + 1; j < pool.length; j++) {
    const a = pool[i].norm, b = pool[j].norm;
    const jw = jaroWinkler(a, b);
    const sameCologne = colognePhonetics(a) === colognePhonetics(b);
    const sameDM = doubleMetaphonePrimary(a) === doubleMetaphonePrimary(b);
    if (jw > 0.84 || (sameCologne && jw > 0.75)) pairs.push({ a, b, jw: +jw.toFixed(3), cologne: sameCologne, dm: sameDM });
  }
}

const kept = pool.filter((p) => !p.issues.some((i) => i.verdict === "DISCARD"));
const discarded = pool.filter((p) => p.issues.some((i) => i.verdict === "DISCARD"));

mkdirSync(new URL("../data/", import.meta.url), { recursive: true });
writeFileSync(new URL(`../data/stage2-${BATCH}.json`, import.meta.url), JSON.stringify({
  screenedAt: TS, input: CANDIDATES.length, unique: pool.length, duplicatesDropped: dupCount,
  kept: kept.map(({ issues, warns, ...rest }) => ({ ...rest, warns })),
  discarded: discarded.map(({ name, norm, issues }) => ({ name, norm, issues })),
  internalPairs: pairs,
}, null, 2));

console.log(`Stage 2 complete: ${CANDIDATES.length} input, ${pool.length} unique, ${kept.length} kept, ${discarded.length} discarded, ${pairs.length} internal similarity pairs.`);
for (const d of discarded) console.log(`  DISCARD ${d.name}: ${d.issues.map((i) => i.rule).join("; ")}`);
console.log("Warnings (kept but flagged):");
for (const k of kept) for (const w of k.warns) console.log(`  WARN ${k.name}: ${w.warn}`);
