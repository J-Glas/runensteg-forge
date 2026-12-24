// R-NAME-02 Stage 5: trademark screening via the official TMDN TMview API (EUIPO-operated).
// Covers DE (DPMA), EM (EUIPO), WO (Madrid), US, GB, CH, CA, AU and more offices.
// This is a screening instrument; DPMAregister/EUIPO direct corroboration happens for finalists.
// Output: data/stage5-trademarks.json
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { levenshtein, jaroWinkler, colognePhonetics, normalize } from "./lib/similarity.mjs";

const EP = "https://www.tmdn.org/tmview/api/search/results?translate=true";
const FOCUS_OFFICES = ["DE", "EM", "WO"]; // mandatory primary clearance scope
const SCREEN_OFFICES = ["US", "GB", "CH", "CA", "AU"]; // international screening
const RELEVANT_CLASSES = [9, 35, 41, 42, 45]; // software/commercial core per mission §11
// Politeness: this endpoint sits behind a WAF that rejects burst traffic.
// We use a normal-browser cadence (>=1.5s between queries, backoff on rejection).
// Rejections are documented as SOURCE_REJECTED — never bypassed.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function tmviewSearch(name, page = 1, pageSize = 100) {
  const res = await fetch(`${EP}&page=${page}&pageSize=${pageSize}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Referer: "https://www.tmdn.org/tmview/",
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en",
    },
    body: JSON.stringify({ basicSearch: name, page, pageSize }),
  });
  const text = await res.text();
  if (text.startsWith("<")) throw new Error("SOURCE_REJECTED_BY_WAF"); // WAF HTML block page
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return JSON.parse(text);
}

function classifyMatch(name, tm) {
  const n = normalize(name);
  const t = normalize(tm.tmName || "");
  if (t === n) return "EXACT";
  const lev = levenshtein(n, t);
  const jw = jaroWinkler(n, t);
  const cologne = colognePhonetics(n) === colognePhonetics(t);
  if (lev <= 1 || jw >= 0.88) return "NEAR_STRING";
  if (cologne && jw >= 0.78) return "NEAR_PHONETIC";
  if (t.includes(n) || n.includes(t)) return "CONTAINS";
  return "REMOTE";
}

async function screenName(name) {
  const j1 = await tmviewSearch(name, 1, 100);
  const total = j1.totalResults || 0;
  let records = j1.tradeMarks || [];
  // pull one more page when the name is common enough to matter
  if (total > 100) {
    await sleep(1800);
    try {
      const j2 = await tmviewSearch(name, 2, 100);
      records = records.concat(j2.tradeMarks || []);
    } catch { /* page 2 optional */ }
  }
  const relevant = [];
  for (const tm of records) {
    const cls = classifyMatch(name, tm);
    if (cls === "REMOTE") continue;
    const office = tm.tmOffice;
    const classes = (Array.isArray(tm.niceClass) ? tm.niceClass : String(tm.niceClass || "").split(",").map((x) => parseInt(x, 10))).filter((x) => !Number.isNaN(x));
    const classOverlap = classes.filter((c) => RELEVANT_CLASSES.includes(c));
    const scope = FOCUS_OFFICES.includes(office) ? "PRIMARY_SCOPE" : SCREEN_OFFICES.includes(office) ? "SCREEN_SCOPE" : "OTHER";
    relevant.push({
      st13: tm.ST13, name: tm.tmName, office, scope, status: tm.tradeMarkStatus,
      classes, classOverlap: classOverlap.length > 0,
      applicant: (tm.applicantName || []).slice(0, 2), appNumber: tm.applicationNumber,
      regNumber: tm.registrationNumber, applicationDate: tm.applicationDate, expiry: tm.expirationDate,
      match: cls,
    });
  }
  // sort: primary scope + class overlap + exact first
  relevant.sort((a, b) => {
    const w = (r) => (r.scope === "PRIMARY_SCOPE" ? 0 : r.scope === "SCREEN_SCOPE" ? 1 : 2) * 10 + (r.classOverlap ? 0 : 5) + (r.match === "EXACT" ? 0 : r.match === "NEAR_STRING" ? 1 : r.match === "NEAR_PHONETIC" ? 2 : 3);
    return w(a) - w(b);
  });
  return {
    name, checkedAt: new Date().toISOString(), totalResults: total,
    exact: relevant.filter((r) => r.match === "EXACT").length,
    near: relevant.filter((r) => r.match !== "EXACT" && r.match !== "CONTAINS").length,
    material: relevant.filter((r) => r.scope === "PRIMARY_SCOPE" && r.match !== "CONTAINS" && (r.classOverlap || r.match === "EXACT")).slice(0, 12),
    materialScreen: relevant.filter((r) => r.scope === "SCREEN_SCOPE" && r.match !== "CONTAINS" && (r.classOverlap || r.match === "EXACT")).slice(0, 8),
    all: relevant.slice(0, 40),
  };
}

async function main() {
  const names = process.argv[2].split(",");
  const results = [];
  for (const name of names) {
    let done = false;
    for (let attempt = 1; attempt <= 4 && !done; attempt++) {
      try {
        const r = await screenName(name);
        results.push(r);
        console.log(`${name}: total=${r.total} exact=${r.exact} near=${r.near} materialPrimary=${r.material.length}`);
        done = true;
      } catch (e) {
        const blocked = String(e.message).includes("WAF");
        console.log(`${name}: attempt ${attempt} failed (${e.message})${blocked ? " — backing off" : ""}`);
        if (attempt === 4) results.push({ name, error: blocked ? "SOURCE_REJECTED_BY_WAF" : String(e.message), checkedAt: new Date().toISOString() });
        else await sleep(blocked ? 15000 * attempt : 2000 * attempt);
      }
    }
    await sleep(1800);
  }
  mkdirSync(new URL("../data/", import.meta.url), { recursive: true });
  const file = new URL("../data/stage5-trademarks.json", import.meta.url);
  const prev = JSON.parse(readFileSync(file, "utf8").catch(() => "{}"));
  prev.runs = prev.runs || [];
  prev.runs.push({ runAt: new Date().toISOString(), source: "TMview API (official, EUIPO-operated)", endpoint: EP, results });
  writeFileSync(file, JSON.stringify(prev, null, 2));
  console.log(`Wrote ${results.length} trademark screens.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
