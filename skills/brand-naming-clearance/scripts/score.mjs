// R-NAME-02 Stage 8: weighted brand scoring (Mission §31) + mandatory gate classification (§30).
// Input: data/stage8-input.json (subscores with evidence references, human/AI-assessed)
// This script only computes deterministic totals — subscores are assessed with evidence elsewhere.
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";

const WEIGHTS = {
  trademarkLegal: { max: 30, label: "Markenrechtliches Risiko ( invers : weniger Risiko = mehr Punkte )" },
  domainCost: { max: 20, label: "Domain-Verfügbarkeit & nachhaltige Kosten" },
  distinctiveness: { max: 15, label: "Marken-Distinktivität" },
  memorability: { max: 10, label: "Merkbarkeit & Aussprechbarkeit" },
  international: { max: 10, label: "Internationale Eignung (DE/EN/+)" },
  expansion: { max: 5, label: "Erweiterbarkeit (Brand Architecture)" },
  seo: { max: 5, label: "SEO-Suchidentität" },
  ecosystem: { max: 5, label: "Digitales Ökosystem & Handles" },
};

const GATES = ["DOMAIN", "MATERIAL_TRADEMARK_CONFLICT", "EXISTING_SOFTWARE_BRAND", "DISTINCTIVENESS", "THIRD_PARTY_RIGHTS", "LINGUISTIC_RISK", "RESEARCH_COMPLETENESS", "EVIDENCE_INTEGRITY"];
const GATE_VALUES = ["PASS", "FAIL", "BLOCKED", "NOT VERIFIED"];

const input = JSON.parse(readFileSync(new URL("../data/stage8-input.json", import.meta.url), "utf8"));

function validateEntry(entry) {
  const errors = [];
  let total = 0;
  for (const [k, w] of Object.entries(WEIGHTS)) {
    const v = entry.scores?.[k];
    if (typeof v !== "number" || v < 0 || v > w.max) errors.push(`score.${k} must be 0..${w.max}`);
    else total += v;
  }
  for (const g of GATES) {
    if (!GATE_VALUES.includes(entry.gates?.[g])) errors.push(`gate.${g} must be one of ${GATE_VALUES.join("|")}`);
  }
  if (!["HIGH", "MEDIUM", "LOW_PRELIMINARY", "INCOMPLETE"].includes(entry.legalRisk)) errors.push("legalRisk invalid");
  // gate consistency: failed mandatory gate ⇒ cannot be LOW_PRELIMINARY
  if (entry.gates && Object.values(entry.gates).includes("FAIL") && entry.legalRisk === "LOW_PRELIMINARY") {
    errors.push("inconsistency: failed gate with LOW_PRELIMINARY risk");
  }
  return { errors, total };
}

const out = { computedAt: new Date().toISOString(), weights: WEIGHTS, entries: [] };
for (const entry of input.entries) {
  const { errors, total } = validateEntry(entry);
  out.entries.push({
    name: entry.name,
    scores: entry.scores,
    scoreEvidence: entry.scoreEvidence,
    gates: entry.gates,
    legalRisk: entry.legalRisk,
    totalScore: errors.length ? null : total,
    validationErrors: errors,
    hardGatePass: errors.length === 0 && !Object.values(entry.gates || {}).includes("FAIL") && !Object.values(entry.gates || {}).includes("BLOCKED") && !Object.values(entry.gates || {}).includes("NOT VERIFIED"),
  });
}
out.entries.sort((a, b) => (b.totalScore ?? -1) - (a.totalScore ?? -1));

mkdirSync(new URL("../data/", import.meta.url), { recursive: true });
writeFileSync(new URL("../data/stage8-scores.json", import.meta.url), JSON.stringify(out, null, 2));
for (const e of out.entries) {
  console.log(`${e.name}: total=${e.totalScore} legal=${e.legalRisk} hardGates=${e.hardGatePass ? "PASS" : "NOT CLEAN"} ${e.validationErrors.length ? "errors: " + e.validationErrors.join("; ") : ""}`);
}
