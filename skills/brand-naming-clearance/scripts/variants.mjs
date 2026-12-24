// R-NAME-02 Stage 7: variant & similarity research pack for finalists (Mission §15).
// Usage: node scripts/variants.mjs name1,name2
// Output: data/stage7-variants.json
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { variants, levenshtein, doubleMetaphonePrimary, colognePhonetics, normalize } from "./lib/similarity.mjs";

const names = process.argv[2].split(",").map((n) => n.trim()).filter(Boolean);

const pack = names.map((name) => {
  const s = normalize(name);
  const vs = variants(s);
  const targets = [...new Set([
    ...vs.filter((v) => levenshtein(s, v) === 1).slice(0, 60),
    s.replace(/k/g, "c"), s.replace(/z/g, "s"), s + "app", s + "hq", "get" + s, "my" + s,
    s.slice(0, -1), s.slice(1), s + "s", s.replace(/a/g, "e").slice(0, 12),
  ])].filter((v) => v && v !== s && v.length >= 3);
  return {
    name: s,
    generatedAt: new Date().toISOString(),
    algorithmicSuite: {
      levenshtein: "edit distance 1-neighborhood generated",
      damerauLevenshtein: "available in lib/similarity.mjs",
      jaroWinkler: "pair scoring in stage2 internal pairs",
      ngram: "bigram similarity available",
      doubleMetaphone: doubleMetaphonePrimary(s),
      colognePhonetics: colognePhonetics(s),
    },
    variantCount: vs.length,
    variants: vs,
    researchTargets: targets,
  };
});

mkdirSync(new URL("../data/", import.meta.url), { recursive: true });
const file = new URL("../data/stage7-variants.json", import.meta.url);
let prev = {};
try { prev = JSON.parse(readFileSync(file, "utf8")); } catch { prev = {}; }
prev.runs = prev.runs || [];
prev.runs.push({ runAt: new Date().toISOString(), pack });
writeFileSync(file, JSON.stringify(prev, null, 2));
for (const p of pack) console.log(`${p.name}: ${p.variantCount} variants, ${p.researchTargets.length} explicit research targets, cologne=${p.algorithmicSuite.colognePhonetics}, dm=${p.algorithmicSuite.doubleMetaphone}`);
