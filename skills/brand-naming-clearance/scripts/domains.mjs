// R-NAME-02 Stage 3: authoritative domain availability gate.
// RDAP (bootstrap via rdap.org + direct registry endpoints) + WHOIS port 43 (.de/.ai) + DNS sanity.
// Output: data/stage3-domains.json — statuses per mission §21:
//   AVAILABLE_PRELIMINARY (RDAP 404 + corroborating evidence), REGISTERED, UNKNOWN, NOT_VERIFIED.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import net from "node:net";
import dns from "node:dns/promises";

const MANDATORY_TLDS = ["app", "de", "tech", "ai"];
const SUPPLEMENTARY_TLDS = ["com", "net", "org", "io", "eu"]; // collision check only (Mission §24)

const RDAP = {
  app: (d) => `https://pubapi.registry.google/rdap/domain/${d}`,
  de: (d) => `https://rdap.denic.de/domain/${d}`,
  tech: (d) => `https://rdap.org/domain/${d}`, // IANA bootstrap redirector
  com: (d) => `https://rdap.org/domain/${d}`,
  net: (d) => `https://rdap.org/domain/${d}`,
  org: (d) => `https://rdap.org/domain/${d}`,
  io: (d) => `https://rdap.org/domain/${d}`,
  eu: (d) => `https://rdap.org/domain/${d}`,
};

const WHOIS_HOSTS = { de: { host: "whois.denic.de", query: (d) => `-T dn,ace ${d}` }, ai: { host: "whois.nic.ai", query: (d) => d } };

function whois(domain, tld) {
  return new Promise((resolve) => {
    const cfg = WHOIS_HOSTS[tld];
    if (!cfg) return resolve({ ok: false, error: "no-whois-config" });
    const sock = net.createConnection({ host: cfg.host, port: 43, timeout: 10000 });
    let data = "";
    const finish = (result) => { try { sock.destroy(); } catch {} resolve(result); };
    sock.on("connect", () => sock.write(cfg.query(domain) + "\r\n"));
    sock.on("data", (c) => (data += c.toString("utf8")));
    sock.on("timeout", () => finish({ ok: false, error: "timeout" }));
    sock.on("error", (e) => finish({ ok: false, error: String(e.code || e.message) }));
    sock.on("close", () => finish({ ok: true, raw: data.slice(0, 4000) }));
  });
}

async function rdapLookup(domain) {
  const tld = domain.split(".").pop();
  const url = RDAP[tld]?.(domain);
  if (!url) return { status: "NO_RDAP", http: null };
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/rdap+json", "User-Agent": "R-NAME-02-clearance-research/1.0 (RDAP)" },
      redirect: "follow", signal: AbortSignal.timeout(15000),
    });
    if (res.status === 404) return { status: "NOT_FOUND", http: 404 };
    if (res.status === 429) return { status: "RATE_LIMITED", http: 429 };
    if (!res.ok) return { status: "HTTP_ERROR", http: res.status };
    const j = await res.json().catch(() => null);
    const events = (j?.events || []).map((e) => `${e.eventAction}:${e.eventDate}`).join(",");
    const registrar = j?.entities?.find((e) => (e.roles || []).includes("registrar"))?.vcardArray?.[1]?.find((x) => x[0] === "fn")?.[3] || null;
    const status = (j?.status || []).join(",");
    return { status: "REGISTERED", http: res.status, registrar, rdapStatus: status, events };
  } catch (e) {
    return { status: "NETWORK_ERROR", error: String(e.cause?.code || e.message) };
  }
}

async function dnsCheck(domain) {
  try {
    const a = await dns.resolve4(domain).catch(() => null);
    const ns = await dns.resolveNs(domain).catch(() => null);
    return { resolves: !!(a || ns) };
  } catch { return { resolves: false, error: "dns-lookup-failed" }; }
}

function classifyRdap(tld, r) {
  if (r.status === "NOT_FOUND") {
    // .de RDAP 404 corroborated by whois "free"; .app/.tech 404 = unregistered in registry.
    // Premium pricing is a registrar-level concept: .tech/.ai stay PREMIUM_UNKNOWN until price check.
    return tld === "de" ? "RDAP_404_PENDING_WHOIS" : "RDAP_404_LIKELY_AVAILABLE";
  }
  if (r.status === "REGISTERED") return "REGISTERED";
  return `UNKNOWN_${r.status}`;
}

function classifyWhoisDe(raw) {
  if (!raw) return "WHOIS_FAILED";
  if (/Status:\s*free/i.test(raw)) return "DENIC_FREE";
  if (/Status:\s*connect/i.test(raw)) return "DENIC_REGISTERED";
  return "WHOIS_UNPARSED";
}
function classifyWhoisAi(raw) {
  if (!raw) return "WHOIS_FAILED";
  if (/dropzone|available for application/i.test(raw)) return "NICAI_PREMIUM_DROPZONE";
  if (/domain not found|no matching record|not found|no data found|no object found/i.test(raw)) return "NICAI_NOT_FOUND";
  if (/Domain Name:/i.test(raw)) return "NICAI_REGISTERED";
  return "WHOIS_UNPARSED";
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE_DELAY = parseInt(process.env.DOMAIN_DELAY_MS || "250", 10);

async function checkDomain(name, tld, supplementary = false) {
  const domain = `${name}.${tld}`;
  const out = { domain, tld, checkedAt: new Date().toISOString(), mandatory: !supplementary };
  const r = await rdapLookup(domain);
  out.rdap = r;
  out.rdapClass = classifyRdap(tld, r);
  if (tld === "de" && (r.status === "NOT_FOUND" || r.status === "HTTP_ERROR" || r.status === "NETWORK_ERROR" || r.status === "NO_RDAP")) {
    const w = await whois(domain, "de");
    out.whois = { ok: w.ok, error: w.error, rawSnippet: (w.raw || "").slice(0, 300) };
    out.whoisClass = classifyWhoisDe(w.raw);
  }
  if (tld === "ai") {
    const w = await whois(domain, "ai");
    out.whois = { ok: w.ok, error: w.error, rawSnippet: (w.raw || "").slice(0, 300) };
    out.whoisClass = classifyWhoisAi(w.raw);
    if (out.whoisClass === "NICAI_NOT_FOUND") out.dns = await dnsCheck(domain);
  }
  return out;
}

async function main() {
  const stage2 = JSON.parse(readFileSync(new URL("../data/stage2.json", import.meta.url)));
  const names = process.argv[2] ? process.argv[2].split(",") : stage2.kept.map((k) => k.norm);
  const supplementary = process.argv[3] === "--supplementary";
  const tlds = supplementary ? SUPPLEMENTARY_TLDS : MANDATORY_TLDS;

  const results = [];
  let i = 0;
  for (const name of names) {
    for (const tld of tlds) {
      const res = await checkDomain(name, tld, supplementary);
      results.push(res);
      const marker = res.rdapClass === "RDAP_404_LIKELY_AVAILABLE" || res.whoisClass === "DENIC_FREE" || res.whoisClass === "NICAI_NOT_FOUND" ? " <== AVAILABLE?" : "";
      console.log(`[${++i}/${names.length * tlds.length}] ${res.domain} => ${res.rdapClass}${res.whoisClass ? " / " + res.whoisClass : ""}${marker}`);
      await sleep(BASE_DELAY); // politeness
    }
  }

  const file = new URL(supplementary ? "../data/stage3-supplementary.json" : "../data/stage3-domains.json", import.meta.url);
  const prev = existsSync(file) ? JSON.parse(readFileSync(file)) : { runs: [] };
  prev.runs.push({ runAt: new Date().toISOString(), names: names.length, tlds, results });
  mkdirSync(new URL("../data/", import.meta.url), { recursive: true });
  writeFileSync(file, JSON.stringify(prev, null, 2));
  console.log(`Wrote ${file.href} (${results.length} checks).`);
}

main().catch((e) => { console.error(e); process.exit(1); });
