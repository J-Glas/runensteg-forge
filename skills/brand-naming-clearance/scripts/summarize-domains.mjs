// R-NAME-02: summarize the latest domain-check run into a per-name availability matrix.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const data = JSON.parse(readFileSync(new URL("../data/stage3-domains.json", import.meta.url)));
const run = data.runs[data.runs.length - 1];

// re-classify .ai responses with the Dropzone rule (post-processing, no re-query needed)
function reAi(r) {
  if (r.tld !== "ai" || !r.whois?.rawSnippet) return r.whoisClass;
  if (/dropzone|available for application/i.test(r.whois.rawSnippet)) return "NICAI_PREMIUM_DROPZONE";
  return r.whoisClass;
}

const byName = {};
for (const r of run.results) {
  const name = r.domain.split(".")[0];
  byName[name] = byName[name] || {};
  let status = "UNKNOWN";
  if (r.tld === "de") {
    status = r.rdapClass === "REGISTERED" ? "REGISTERED" : r.whoisClass === "DENIC_FREE" ? "AVAILABLE" : r.whoisClass === "DENIC_REGISTERED" ? "REGISTERED" : "UNKNOWN";
  } else if (r.rdapClass === "REGISTERED") status = "REGISTERED";
  else if (r.rdapClass === "RDAP_404_LIKELY_AVAILABLE") status = r.tld === "tech" ? "AVAILABLE_PREMIUM_UNKNOWN" : "AVAILABLE";
  else if (r.tld === "ai") status = { NICAI_NOT_FOUND: "AVAILABLE_PREMIUM_UNKNOWN", NICAI_REGISTERED: "REGISTERED", NICAI_PREMIUM_DROPZONE: "PREMIUM_DROPZONE" }[reAi(r)] || "UNKNOWN";
  byName[name][r.tld] = status;
  byName[name][`checkedAt_${r.tld}`] = r.checkedAt;
}

const summary = Object.entries(byName).map(([name, tlds]) => {
  const avail = ["app", "de", "tech", "ai"].filter((t) => (tlds[t] || "").startsWith("AVAILABLE"));
  return { name, ...tlds, availableMandatoryCount: avail.length, availableTlds: avail };
}).sort((a, b) => b.availableMandatoryCount - a.availableMandatoryCount);

mkdirSync(new URL("../data/", import.meta.url), { recursive: true });
writeFileSync(new URL("../data/stage3-summary.json", import.meta.url), JSON.stringify({ runAt: run.runAt, names: run.names.length, summary }, null, 2));

const rich = summary.filter((s) => s.availableMandatoryCount >= 1);
console.log(`${rich.length} of ${summary.length} names pass the hard domain gate (>=1 mandatory TLD available):`);
for (const s of rich) {
  console.log(`  ${s.name.padEnd(12)} app=${s.app} de=${s.de} tech=${s.tech} ai=${s.ai}`);
}
