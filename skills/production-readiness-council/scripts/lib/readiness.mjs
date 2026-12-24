// production-readiness-council — deterministic readiness & commercial-protection checks.
//
// Every rule here answers a question the generic engineering audit does not ask: is this
// repository *sellable and shippable*? Release metadata, distribution/packaging, commercial
// protection, privacy, legal artefacts, licensing. Nothing is inferred from prose and no
// check needs the network; each hit carries a file and a line so it can be disproved.
import { join } from 'node:path';
import { readFileSync, statSync } from 'node:fs';
import { clip, isFile, isDir, sha, redact, SEVERITY_ORDER } from '../../../engineering-health-audit/scripts/lib/util.mjs';

/** Readiness areas, in report order. `code` prefixes the stable finding id. */
export const AREAS = {
  release: 'REL',
  distribution: 'DST',
  commercial: 'COM',
  security: 'SEC',
  privacy: 'PRV',
  legal: 'LEG',
  licensing: 'LIC',
};

export const AREA_MODES = ['all', 'release', 'distribution', 'commercial', 'security', 'privacy', 'legal', 'licensing'];

const TTL_BYTES = 384 * 1024; // enough for manifests, docs and config; skips bundles

export function lineOf(text, index) {
  if (index <= 0) return 1;
  let n = 1;
  for (let i = 0; i < index && i < text.length; i++) if (text.charCodeAt(i) === 10) n++;
  return n;
}

const lineText = (text, index) => {
  const s = text.lastIndexOf('\n', index - 1) + 1;
  const e = text.indexOf('\n', index);
  return text.slice(s, e === -1 ? text.length : e);
};

/**
 * Read-only view of the project used by every check. Files are read at most once and
 * never above TTL_BYTES, so a rule cannot pull a 40 MB bundle into memory.
 */
export function buildContext(dir, files) {
  const cache = new Map();
  const list = files.map((f) => f.replace(/\\/g, '/'));

  const read = (rel) => {
    if (cache.has(rel)) return cache.get(rel);
    let text = null;
    try {
      const p = join(dir, rel);
      if (isFile(p) && statSync(p).size <= TTL_BYTES) text = readFileSync(p, 'utf8');
    } catch { text = null; }
    cache.set(rel, text);
    return text;
  };

  const json = (rel) => {
    const text = read(rel);
    if (text === null) return null;
    try { return JSON.parse(text); } catch { return null; }
  };

  const exists = (rel) => list.includes(rel) || isFile(join(dir, rel));

  /** First file whose path matches, preferring the shallowest path. */
  const find = (re) => list
    .filter((f) => re.test(f))
    .sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b))[0] ?? null;

  const findAll = (re) => list.filter((f) => re.test(f)).sort();

  /** Grep one file; returns hit list with evidence and line. */
  const grep = (rel, re, { limit = 20 } = {}) => {
    const text = read(rel);
    if (text === null) return [];
    const hits = [];
    let m;
    const rx = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
    while ((m = rx.exec(text)) && hits.length < limit) {
      hits.push({ file: rel, line: lineOf(text, m.index), evidence: clip(lineText(text, m.index).trim(), 200) });
      if (rx.lastIndex === m.index) rx.lastIndex++;
    }
    return hits;
  };

  const docs = () => findAll(/^(?!node_modules\/).*\.(md|markdown|txt)$/i);
  const docText = () => docs().map((d) => read(d) ?? '').join('\n').toLowerCase();

  return { dir, files: list, read, json, exists, find, findAll, grep, docs, docText };
}

// --------------------------------------------------------------------------- rules
// Each rule: id, area, severity, title, framework, remediation, and `run(ctx)` returning
// hits. `category` maps onto the shared engineering-health vocabulary so both skills can
// reason about the same finding once.

export const RULES = [
  // ---------------------------------------------------------------- release metadata
  {
    id: 'readiness.release.no-version', area: 'release', severity: 'high', category: 'quality',
    title: 'No release version declared', framework: 'Semantic Versioning 2.0.0 / ISO-IEC 25010 maintainability',
    remediation: 'Declare the version in the primary manifest (package.json, pyproject.toml, Cargo.toml or app.json).',
    run: (ctx) => {
      const v = versionOf(ctx);
      return v ? [] : [{ file: ctx.pkgPath ?? 'package.json', line: 1, evidence: 'no `version` field in any manifest' }];
    },
  },
  {
    id: 'readiness.release.placeholder-version', area: 'release', severity: 'medium', category: 'quality',
    title: 'Placeholder version', framework: 'Semantic Versioning 2.0.0',
    remediation: 'Set the real release version; 0.0.0 means the artefact cannot be identified.',
    run: (ctx) => {
      const v = versionOf(ctx);
      return v && /^(0\.0\.0|0\.0|1\.0\.0-placeholder)$/.test(v)
        ? [{ file: ctx.pkgPath ?? 'package.json', line: 1, evidence: `version = ${v}` }] : [];
    },
  },
  {
    id: 'readiness.release.version-drift', area: 'release', severity: 'medium', category: 'quality',
    title: 'Version numbers disagree between manifests', framework: 'Release engineering',
    remediation: 'Keep one authoritative version; derive the others or bump them together.',
    run: (ctx) => {
      const found = allVersions(ctx).filter((v) => v.version);
      const distinct = [...new Set(found.map((v) => v.version))];
      if (distinct.length < 2) return [];
      return [{ file: found[0].file, line: 1,
        evidence: found.map((v) => `${v.file}=${v.version}`).join(', ') }];
    },
  },
  {
    id: 'readiness.release.no-changelog', area: 'release', severity: 'medium', category: 'quality',
    title: 'No changelog', framework: 'Keep a Changelog',
    remediation: 'Add CHANGELOG.md and record what changed for each released version.',
    run: (ctx) => (findDoc(ctx, /^CHANGELOG(\.md|\.markdown|\.txt)?$/i) ? []
      : [{ file: 'CHANGELOG.md', line: 1, evidence: 'no CHANGELOG at the repository root' }]),
  },
  {
    id: 'readiness.release.no-readme', area: 'release', severity: 'medium', category: 'quality',
    title: 'No README', framework: 'ISO/IEC 25010 usability',
    remediation: 'Add a README covering what the product is, how to install it and how to get support.',
    run: (ctx) => (ctx.find(/^README(\.md|\.markdown|\.txt)?$/i) ? []
      : [{ file: 'README.md', line: 1, evidence: 'no README at the repository root' }]),
  },
  {
    id: 'readiness.release.no-security-policy', area: 'release', severity: 'medium', category: 'security',
    title: 'No vulnerability disclosure policy', framework: 'NIST SSDF PW.8 / ISO 29147',
    remediation: 'Add SECURITY.md with a private reporting channel and a response expectation.',
    run: (ctx) => (findDoc(ctx, /^(SECURITY)(\.md|\.txt)?$/i) ? []
      : [{ file: 'SECURITY.md', line: 1, evidence: 'no SECURITY.md at the repository root or in docs/' }]),
  },
  {
    id: 'readiness.release.no-engines', area: 'release', severity: 'low', category: 'quality',
    title: 'No runtime/toolchain constraint', framework: 'Twelve-Factor App (IV: backing services are attached)',
    remediation: 'Declare `engines.node` and `packageManager` so an install is reproducible.',
    run: (ctx) => {
      const pkg = ctx.json('package.json');
      if (!pkg) return [];
      const locked = ctx.exists('pnpm-lock.yaml') || ctx.exists('package-lock.json') || ctx.exists('yarn.lock');
      if (!locked) return [];
      const missing = [];
      if (!pkg.engines?.node) missing.push('engines.node');
      if (!pkg.packageManager) missing.push('packageManager');
      return missing.length ? [{ file: 'package.json', line: 1, evidence: `missing ${missing.join(' and ')}` }] : [];
    },
  },

  // -------------------------------------------------------------------- distribution
  {
    id: 'readiness.distribution.publishable-root', area: 'distribution', severity: 'medium', category: 'supply-chain',
    title: 'Root package is not marked private', framework: 'Defence in depth / accidental-publication control',
    remediation: 'Set `"private": true` on the repository root package so a stray `npm publish` cannot ship it.',
    run: (ctx) => {
      const pkg = ctx.json('package.json');
      if (!pkg || pkg.private === true) return [];
      return [{ file: 'package.json', line: 1,
        evidence: `publishable: name=${pkg.name ?? '(none)'}, private=${String(pkg.private)}` }];
    },
  },
  {
    id: 'readiness.distribution.no-files-field', area: 'distribution', severity: 'medium', category: 'supply-chain',
    title: 'Publishable package without a file allowlist', framework: 'Least privilege / artefact minimisation',
    remediation: 'List shipped paths in `files` so tests, fixtures and sources-in-progress never reach a registry.',
    run: (ctx) => {
      const pkg = ctx.json('package.json');
      if (!pkg || pkg.private === true || Array.isArray(pkg.files)) return [];
      return [{ file: 'package.json', line: 1, evidence: 'no `files` allowlist on a publishable package' }];
    },
  },
  {
    id: 'readiness.distribution.no-lockfile', area: 'distribution', severity: 'high', category: 'supply-chain',
    title: 'Dependencies without a lockfile', framework: 'SLSA / OpenSSF Scorecard (Pinned-Dependencies)',
    remediation: 'Commit the lockfile for the package manager in use; an install must be reproducible.',
    run: (ctx) => {
      const pkg = ctx.json('package.json');
      if (!pkg) return [];
      const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
      if (!Object.keys(deps).length) return [];
      const locks = ['pnpm-lock.yaml', 'package-lock.json', 'yarn.lock', 'bun.lockb'];
      return locks.some((l) => ctx.exists(l)) ? []
        : [{ file: 'package.json', line: 1, evidence: 'dependencies declared, no lockfile present' }];
    },
  },
  {
    id: 'readiness.distribution.debug-build-in-prod', area: 'distribution', severity: 'high', category: 'security',
    title: 'Developer tooling enabled in the shipped build', framework: 'OWASP ASVS V14.1 (build and deploy)',
    remediation: 'Disable devtools, source maps and dev-only panels in production builds.',
    run: (ctx) => {
      const hits = [];
      for (const f of ctx.findAll(/\.(ts|js|mjs|cjs|tsx|jsx)$/)) {
        if (/node_modules\//.test(f) || /(^|\/)(tests?|__tests__|spec)\//.test(f)) continue;
        for (const h of ctx.grep(f, /(?:devTools|openDevTools|devtools)\s*[:=]\s*true|enableDevTools\s*[:=]\s*true/, { limit: 3 })) {
          hits.push({ ...h, evidence: `${h.evidence} — production build would ship developer tooling` });
        }
      }
      return hits.slice(0, 5);
    },
  },
  {
    id: 'readiness.distribution.sourcemaps-shipped', area: 'distribution', severity: 'medium', category: 'security',
    title: 'Source maps enabled for a distributable build', framework: 'Secure-by-default / IP protection',
    remediation: 'Ship without inline sources, or restrict maps to internal error reporting.',
    run: (ctx) => {
      const hits = [];
      for (const f of ctx.findAll(/(^|\/)(vite|rollup|webpack|esbuild|tsup|electron-builder)[^/]*\.(ts|js|mjs|cjs|json|ya?ml)$/)) {
        for (const h of ctx.grep(f, /sourcemap\s*[:=]\s*(?:true|['"]inline['"]|['"]both['"])|sourceMap\s*:\s*true/, { limit: 3 })) {
          hits.push(h);
        }
      }
      return hits.slice(0, 5);
    },
  },
  {
    id: 'readiness.distribution.build-artifacts-tracked', area: 'distribution', severity: 'medium', category: 'quality',
    title: 'Build output present in the working tree', framework: 'Repository hygiene / reproducible artefacts',
    remediation: 'Ignore build output (`dist/`, `build/`, `out/`) and rebuild from source.',
    run: (ctx) => {
      const gi = ctx.read('.gitignore');
      if (gi === null) return [];
      const offenders = ['dist', 'build', 'out', 'coverage'].filter((d) => isDir(join(ctx.dir, d)) && !new RegExp(`(^|\\n)\\s*${d}/?\\s*(\\n|$)`, 'm').test(gi));
      return offenders.map((d) => ({ file: '.gitignore', line: 1, evidence: `${d}/ exists but is not ignored` }));
    },
  },
  {
    id: 'readiness.distribution.unsigned-auto-update', area: 'distribution', severity: 'high', category: 'security',
    title: 'Auto-update without signature verification', framework: 'SLSA / NIST SSDF PS.2 / click-fix supply chain',
    remediation: 'Verify the update signature before installing it, or use the platform verifier.',
    run: (ctx) => {
      const hits = [];
      for (const f of ctx.findAll(/\.(ts|js|mjs|cjs)$/)) {
        if (/node_modules\//.test(f) || /(^|\/)(tests?|__tests__|spec)\//.test(f)) continue;
        const text = ctx.read(f);
        if (!text || !/autoUpdater|electron-updater|checkForUpdates\s*\(/.test(text)) continue;
        if (/signature|verifySignature|notarize|publicKey|verifyUpdate/.test(text)) continue;
        hits.push({ file: f, line: lineOf(text, text.search(/autoUpdater|electron-updater/)), evidence: 'auto-update flow with no verification step in the same module' });
      }
      return hits.slice(0, 5);
    },
  },
  {
    id: 'readiness.distribution.extension-manifest-incomplete', area: 'distribution', severity: 'medium', category: 'quality',
    title: 'Extension manifest missing store-required metadata', framework: 'Browser-extension distribution requirements',
    remediation: 'Fill name, description, version and icons — a store listing cannot be produced otherwise.',
    run: (ctx) => {
      const mf = ctx.json('packages/extension/manifest.json') ?? ctx.json('manifest.json') ?? ctx.json('packages/extension/public/manifest.json');
      if (!mf) return [];
      const missing = ['name', 'description', 'version'].filter((k) => !mf[k]);
      if (!mf.icons && !mf.action?.default_icon) missing.push('icons');
      return missing.length ? [{ file: 'manifest.json', line: 1, evidence: `missing ${missing.join(', ')}` }] : [];
    },
  },
  {
    id: 'readiness.distribution.mobile-metadata-incomplete', area: 'distribution', severity: 'medium', category: 'quality',
    title: 'Mobile release metadata incomplete', framework: 'App-store submission requirements',
    remediation: 'Declare version, iOS bundleIdentifier and Android package so the artefact is identifiable.',
    run: (ctx) => {
      const app = ctx.json('packages/mobile/app.json') ?? ctx.json('app.json');
      if (!app) return [];
      const cfg = app.expo ?? app;
      const missing = [];
      if (!cfg.version) missing.push('version');
      if (!cfg.ios?.bundleIdentifier) missing.push('ios.bundleIdentifier');
      if (!cfg.android?.package) missing.push('android.package');
      return missing.length ? [{ file: 'app.json', line: 1, evidence: `missing ${missing.join(', ')}` }] : [];
    },
  },

  // ---------------------------------------------------------------------- commercial
  {
    id: 'readiness.commercial.entitlement-client-side-only', area: 'commercial', severity: 'medium', category: 'security',
    title: 'Entitlement decided only on the client', framework: 'Least privilege / zero trust',
    remediation: 'Re-check the licence server-side before unlocking paid behaviour; treat client flags as hints.',
    run: (ctx) => {
      const hits = [];
      for (const f of ctx.findAll(/packages\/(dashboard|extension|mobile)\/src\/.*\.(ts|tsx|js|mjs)$/)) {
        for (const h of ctx.grep(f, /\b(?:isPro|isPaid|isLicensed|hasLicense|entitlement)\b\s*(?:=|:)\s*(?:true|Boolean|!!)/, { limit: 2 })) hits.push(h);
      }
      return hits.slice(0, 5);
    },
  },
  {
    id: 'readiness.commercial.secret-in-client-bundle', area: 'commercial', severity: 'critical', category: 'security',
    title: 'Credential-shaped literal in client code', framework: 'OWASP ASVS V6.4 / CWE-798',
    remediation: 'Rotate the value and move it behind the backend; a shipped bundle is public.',
    run: (ctx) => {
      const hits = [];
      const re = /\b(?:sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{30,}|ghp_[A-Za-z0-9]{30,}|xox[baprs]-[A-Za-z0-9-]{10,})/;
      for (const f of ctx.findAll(/packages\/(dashboard|extension|mobile)\/(src|public)\/.*\.(ts|tsx|js|mjs|json)$/)) {
        for (const h of ctx.grep(f, re, { limit: 2 })) hits.push(h);
      }
      return hits.slice(0, 5);
    },
  },
  {
    id: 'readiness.commercial.no-integrity-boundary', area: 'commercial', severity: 'medium', category: 'security',
    title: 'No integrity boundary for shipped client code', framework: 'Defence in depth / OWASP ASVS V14',
    remediation: 'Ship a content-security policy or an integrity check so a tampered client is detectable.',
    run: (ctx) => {
      // A policy only bounds integrity when it is not itself permissive: an
      // unsafe-eval or script-src 'unsafe-inline' policy is reported by the
      // csp rule and must not also silence this one.
      const sound = (text) => {
        const policies = String(text).match(/content-security-policy["'\s:=>]*[^\n]*/gi) ?? [];
        if (!policies.length) return false;
        return policies.every((p) => !/'unsafe-eval'/.test(p) && !/script-src[^;]*'unsafe-inline'/.test(p));
      };
      const manifests = ctx.findAll(/(^|\/)manifest\.json$/);
      const hasCsp = manifests.some((m) => sound(ctx.read(m) ?? ''));
      const hasHtml = ctx.findAll(/\.html$/).some((h) => sound(ctx.read(h) ?? ''));
      const hasHelmet = ctx.findAll(/\.(ts|js|mjs)$/).some((f) => /helmet|contentSecurityPolicy|X-Content-Type-Options/i.test(ctx.read(f) ?? ''));
      if (hasCsp || hasHtml || hasHelmet) return [];
      return [{ file: manifests[0] ?? 'index.html', line: 1, evidence: 'no CSP, no integrity check and no security headers found' }];
    },
  },
  {
    id: 'readiness.commercial.telemetry-without-disclosure', area: 'commercial', severity: 'medium', category: 'security',
    title: 'Telemetry shipped without user-facing disclosure', framework: 'GDPR Art. 13 / ePrivacy',
    remediation: 'Document what is collected in the privacy policy and expose an off switch.',
    run: (ctx) => {
      const sends = ctx.findAll(/\.(ts|tsx|js|mjs)$/).filter((f) => /node_modules\//.test(f) === false
        && /(^|\/)(telemetry|analytics|metrics|usage|tracking)/i.test(f) || /telemetry|analytics/.test(ctx.read(f) ?? ''));
      if (!sends.length) return [];
      const doc = ctx.docText();
      if (/telemetry|analytics/.test(doc) && /(opt[- ]?out|disable|consent|ablehnen|deaktivieren)/.test(doc)) return [];
      return [{ file: sends[0], line: 1, evidence: 'telemetry/analytics code found, no documented disclosure or opt-out' }];
    },
  },

  // ------------------------------------------------------------------------- security
  {
    id: 'readiness.security.csp-unsafe-directives', area: 'security', severity: 'medium', category: 'security',
    title: 'Content-Security-Policy allows unsafe sources', framework: 'OWASP ASVS V14.4 / CSP Level 3',
    remediation: "Remove 'unsafe-inline' and 'unsafe-eval'; use nonces or hashes.",
    run: (ctx) => {
      const hits = [];
      // A policy value quotes its directives ('unsafe-inline'), whereas a check that *forbids*
      // them writes /unsafe-inline/ as a pattern. Requiring the quoted form keeps validators,
      // which are the opposite of a defect, out of the report.
      const QUOTED = /'unsafe-(?:inline|eval)'/;
      const sources = [
        ...ctx.findAll(/\.html$/),
        ...ctx.findAll(/manifest\.json$/),
        ...ctx.findAll(/\.(ts|js|mjs)$/).filter((f) => !/node_modules\//.test(f)
          && /Content-Security-Policy|content_security_policy|script-src|default-src/i.test(ctx.read(f) ?? '')),
      ];
      for (const f of [...new Set(sources)]) {
        for (const h of ctx.grep(f, QUOTED, { limit: 4 })) {
          const line = h.evidence;
          // 'unsafe-eval' is never acceptable; 'unsafe-inline' only in a script/default-src.
          if (/'unsafe-eval'/.test(line)) { hits.push(h); continue; }
          if (/(?:script-src|default-src)[^;]*'unsafe-inline'/.test(line)) { hits.push(h); continue; }
          if (!/(?:script-src|default-src|style-src)/.test(line) && /'unsafe-inline'/.test(line)) hits.push(h);
        }
      }
      return hits.slice(0, 5);
    },
  },
  {
    id: 'readiness.security.overbroad-permissions', area: 'security', severity: 'medium', category: 'security',
    title: 'Overbroad client permissions', framework: 'Least privilege / OWASP ASVS V4',
    remediation: 'Narrow host permissions to the Moodle instance the product actually talks to.',
    run: (ctx) => {
      const hits = [];
      // `tabs` and `storage` are ordinary permissions for a bridge extension; what matters is a
      // wildcard host or a request-inspection capability. Optional permissions are user-granted at
      // runtime and are not part of the installed surface, and build output is not the manifest.
      const OVERBROAD = /"(?:<all_urls>|<all_hosts>|\*:\/\/\*\/\*|webRequest|debugger|proxy)"/;
      for (const m of ctx.findAll(/(^|\/)manifest\.json$/)) {
        if (/(^|\/)(dist|dist-store|build|out|release)\//.test(m)) continue;
        for (const h of ctx.grep(m, OVERBROAD, { limit: 4 })) {
          if (/optional_host_permissions/.test(h.evidence)) continue;
          hits.push(h);
        }
      }
      return hits;
    },
  },
  {
    id: 'readiness.security.debug-endpoint', area: 'security', severity: 'high', category: 'security',
    title: 'Debug or test endpoint registered in server code', framework: 'OWASP ASVS V8.4 / CWE-489',
    remediation: 'Remove the route or gate it behind an explicit development-only flag.',
    run: (ctx) => {
      const hits = [];
      for (const f of ctx.findAll(/\.(ts|js|mjs)$/)) {
        if (/node_modules\//.test(f) || /(^|\/)(tests?|__tests__|spec|scripts)\//.test(f)) continue;
        for (const h of ctx.grep(f, /\.(?:get|post|put|patch|delete)\(\s*['"]\/(?:__)?debug/i, { limit: 3 })) hits.push(h);
      }
      return hits.slice(0, 5);
    },
  },
  {
    id: 'readiness.security.stack-trace-to-client', area: 'security', severity: 'medium', category: 'security',
    title: 'Stack trace returned to the caller', framework: 'OWASP ASVS V7.4 / CWE-209',
    remediation: 'Return a correlation id; log the stack server-side.',
    run: (ctx) => {
      const hits = [];
      const sink = /(?:res|reply|response|ctx)\.(?:json|send|status|write|body)/;
      for (const f of ctx.findAll(/\.(ts|js|mjs)$/)) {
        if (/node_modules\//.test(f) || /(^|\/)(tests?|__tests__|spec)\//.test(f)) continue;
        const text = ctx.read(f);
        if (!text || !/\.stack\b/.test(text)) continue;
        for (const h of ctx.grep(f, /\.stack\b/, { limit: 10 })) {
          const idx = text.split(/\r?\n/).slice(0, Math.max(0, h.line - 1)).join('\n').length;
          const window = text.slice(Math.max(0, idx - 240), idx + 240);
          if (sink.test(window)) { hits.push(h); break; }
        }
      }
      return hits.slice(0, 5);
    },
  },
  {
    id: 'readiness.security.plaintext-remote-endpoint', area: 'security', severity: 'high', category: 'security',
    title: 'http:// endpoint used for non-local traffic', framework: 'OWASP ASVS V9.1 / CWE-319',
    remediation: 'Use https:// for anything that leaves the machine.',
    run: (ctx) => {
      const hits = [];
      // A DOCTYPE, an XML namespace or a schema URL is an identifier, not traffic. Generated
      // SBOMs are full of them, which once made this rule the loudest false alarm in the tool.
      const NOT_TRAFFIC = /<!DOCTYPE|xmlns|xsi:schemaLocation|PUBLIC\s+["']-/i;
      // http on a private-range or link-local address is a LAN appliance; a local-first product is
      // allowed to talk to it. Only a public host over plaintext is a defect.
      const PRIVATE_HOST = /^http:\/\/(?:10\.|127\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2[0-9]|3[01])\.|[a-z0-9-]+\.local)/i;
      const GENERATED = /(^|\/)(sbom|.*\.cdx\.json|.*\.spdx\.json|compliance\/.*\.json)$/i;
      for (const f of ctx.findAll(/\.(ts|tsx|js|mjs|json)$/)) {
        if (/node_modules\//.test(f) || /(^|\/)(tests?|__tests__|spec)\//.test(f) || GENERATED.test(f)) continue;
        for (const h of ctx.grep(f, /['"`]http:\/\/(?!127\.0\.0\.1|localhost|\[::1\])[A-Za-z0-9.-]+/, { limit: 5 })) {
          if (NOT_TRAFFIC.test(h.evidence)) continue;
          // Test the URL itself, not the whole line: the endpoint may sit behind other quotes
          // in an attribute or an object literal.
          const url = /http:\/\/[^\s'"`]+/.exec(h.evidence)?.[0] ?? '';
          if (PRIVATE_HOST.test(url)) continue;
          hits.push(h);
        }
      }
      return hits.slice(0, 5);
    },
  },
  {
    id: 'readiness.security.no-security-headers', area: 'security', severity: 'medium', category: 'security',
    title: 'No security headers on the HTTP surface', framework: 'OWASP ASVS V14.4 / OWASP Secure Headers',
    remediation: 'Set X-Content-Type-Options, Referrer-Policy, X-Frame-Options and a CSP on every response.',
    run: (ctx) => {
      const servers = ctx.findAll(/\.(ts|js|mjs)$/).filter((f) => /node_modules\//.test(f) === false
        && /Fastify|express\(\)|createServer|Hono/.test(ctx.read(f) ?? ''));
      if (!servers.length) return [];
      const headers = servers.some((f) => /helmet|X-Content-Type-Options|Content-Security-Policy|Referrer-Policy/.test(ctx.read(f) ?? ''));
      return headers ? [] : [{ file: servers[0], line: 1, evidence: 'HTTP server without security headers' }];
    },
  },

  // -------------------------------------------------------------------------- privacy
  {
    id: 'readiness.privacy.no-policy', area: 'privacy', severity: 'high', category: 'quality',
    title: 'No privacy policy', framework: 'GDPR Art. 13 / 14',
    remediation: 'Add a privacy policy covering what is stored, where, for how long and how to delete it.',
    run: (ctx) => {
      const personal = /telemetry|analytics|email|user(?:name)?|password|cookie|session/i.test(ctx.docText() + ctx.files.join(' '));
      if (findDoc(ctx, /^(PRIVACY|DATENSCHUTZ)[^/]*\.(md|txt|html?)$/i)) return [];
      return [{ file: 'PRIVACY.md', line: 1,
        severity: personal ? 'high' : 'medium',
        evidence: personal ? 'personal-looking data in code/docs, no privacy policy' : 'no privacy policy' }];
    },
  },
  {
    id: 'readiness.privacy.no-retention-statement', area: 'privacy', severity: 'medium', category: 'quality',
    title: 'No data-retention statement', framework: 'GDPR Art. 5(1)(e) storage limitation',
    remediation: 'State how long each category of data is kept and what deletes it.',
    run: (ctx) => (/retention|aufbewahrung|speicherdauer|deleted after|löschen/i.test(ctx.docText()) ? []
      : [{ file: 'PRIVACY.md', line: 1, evidence: 'no retention period documented' }]),
  },
  {
    id: 'readiness.privacy.pii-in-logs', area: 'privacy', severity: 'medium', category: 'security',
    title: 'Personal data written to logs', framework: 'GDPR Art. 32 / CWE-532',
    remediation: 'Log identifiers, never the personal value; redact at the logger boundary.',
    run: (ctx) => {
      const hits = [];
      // Only a real logging sink leaks. `new Error("token is missing")` and a comment that *warns*
      // about credentials are not logs, and matching them made this rule unusable on real code.
      const SINK = /(?:logger|console)\.(?:log|info|warn|error|debug|trace)\s*\(|\b(?:log|logInfo|logWarn|logError|logDebug)\s*\(/;
      const PII = /\b(?:email|password|passwd|token|api[_-]?key|apiKey|bearer|authorization|cardNumber|secret)\b/i;
      for (const f of ctx.findAll(/packages\/backend\/src\/.*\.(ts|js|mjs)$/)) {
        for (const h of ctx.grep(f, /\b(?:logger|console|log|logInfo|logWarn|logError|logDebug)\b/, { limit: 40 })) {
          if (/^\s*(?:\/\/|\*|\/\*)/.test(h.evidence)) continue;
          if (!SINK.test(h.evidence) || !PII.test(h.evidence)) continue;
          hits.push(h);
          if (hits.length >= 5) return hits;
        }
      }
      return hits.slice(0, 5);
    },
  },
  {
    id: 'readiness.privacy.telemetry-default-on', area: 'privacy', severity: 'high', category: 'quality',
    title: 'Telemetry enabled by default', framework: 'GDPR Art. 6/7 / ePrivacy consent',
    remediation: 'Default telemetry off, or make the first launch an explicit opt-in.',
    run: (ctx) => {
      const hits = [];
      for (const f of ctx.findAll(/\.(ts|tsx|js|mjs)$/)) {
        if (/node_modules\//.test(f) || /(^|\/)(tests?|__tests__|spec)\//.test(f)) continue;
        if (!/telemetry|analytics/i.test(ctx.read(f) ?? '')) continue;
        for (const h of ctx.grep(f, /(?:telemetry|analytics)[A-Za-z]*\s*(?:=|:)\s*(?:process\.env\.\w+\s*(?:\?\?|\|\|)\s*true|true)|!==\s*['"]false['"]/, { limit: 2 })) hits.push(h);
      }
      return hits.slice(0, 5);
    },
  },
  {
    id: 'readiness.privacy.undocumented-third-party', area: 'privacy', severity: 'low', category: 'quality',
    title: 'Outbound third-party host not documented', framework: 'GDPR Art. 28 processor documentation',
    remediation: 'List every external processor in the privacy policy.',
    run: (ctx) => {
      const hosts = new Set();
      for (const f of ctx.findAll(/packages\/(backend|desktop)\/src\/.*\.(ts|js|mjs)$/)) {
        for (const h of ctx.grep(f, /https:\/\/([a-z0-9.-]+\.[a-z]{2,})/i, { limit: 10 })) {
          const host = /https:\/\/([a-z0-9.-]+\.[a-z]{2,})/i.exec(h.evidence)?.[1];
          if (host && !/example\.|localhost|127\.0\.0\.1/.test(host)) hosts.add(`${host} (${h.file})`);
        }
      }
      const doc = ctx.docText();
      const undocumented = [...hosts].filter((h) => !doc.includes(h.split(' ')[0]));
      return undocumented.slice(0, 5).map((h) => ({ file: h.split(' ')[1]?.replace(/[()]/g, '') ?? 'docs', line: 1, evidence: `host ${h.split(' ')[0]} appears in code but not in the documentation` }));
    },
  },

  // ---------------------------------------------------------------------------- legal
  {
    id: 'readiness.legal.no-terms', area: 'legal', severity: 'high', category: 'quality',
    title: 'No terms of use or EULA', framework: 'Commercial distribution / contract formation',
    remediation: 'Add TERMS.md (or an EULA) before selling or distributing the product.',
    run: (ctx) => (findDoc(ctx, /^(TERMS|EULA|LICENSE-COMMERCIAL|AGB)[^/]*\.(md|txt|html?)$/i) ? []
      : [{ file: 'TERMS.md', line: 1, evidence: 'no terms/EULA document found' }]),
  },
  {
    // A file with the right name is not a contract. This rule asks whether the document says
    // anything that would actually govern a user relationship.
    id: 'readiness.legal.terms-is-stub', area: 'legal', severity: 'high', category: 'quality',
    title: 'Terms document has no substance', framework: '§§ 305-310 BGB transparency requirement',
    remediation: 'Write the terms: scope, rights granted, prohibited use, defects/warranty, liability, termination, applicable law.',
    run: (ctx) => {
      const file = findDoc(ctx, /^(TERMS|EULA|LICENSE-COMMERCIAL|AGB)[^/]*\.(md|txt|html?)$/i);
      if (!file) return [];
      const text = ctx.read(file) ?? '';
      const missing = [];
      if (text.trim().length < 1500) missing.push('too short to be a contract');
      for (const [what, re] of [
        ['scope of use', /(nutzung|verwendung|scope|licen[cs]e|right of use|nutzungsrecht)/i],
        ['prohibited use', /(untersagt|nicht gestattet|prohibited|may not|darf nicht)/i],
        ['defects or warranty', /(mangel|gewährleist|defect|warrant|haftung|liability)/i],
        ['termination', /(kündig|beendig|terminat)/i],
        ['applicable law', /(anwendbares recht|anwendbarem recht|applicable law|governing law)/i],
      ]) if (!re.test(text)) missing.push(`no section on ${what}`);
      return missing.length ? [{ file, line: 1, evidence: `terms document is thin: ${missing.join('; ')}` }] : [];
    },
  },
  {
    // Draft placeholders are legitimate during preparation, but they must not reach a customer.
    id: 'readiness.legal.open-placeholders', area: 'legal', severity: 'medium', category: 'quality',
    title: 'Legal documents carry unresolved owner placeholders', framework: 'Consumer information duties (§ 5 DDG, Art. 246a EGBGB)',
    remediation: 'Fill the placeholders and record approval status per document before distribution; keep the register of open points.',
    run: (ctx) => {
      const docs = ctx.files.filter((f) => /(^|\/)(legal|compliance)\//i.test(f) && /\.(md|txt)$/i.test(f));
      const hits = [];
      for (const file of docs) {
        const text = ctx.read(file) ?? '';
        const count = (text.match(/\[\[OWNER:[^\]]*\]\]/g) ?? []).length;
        if (count) hits.push({ file, line: 1, evidence: `${count} unresolved owner placeholder(s)` });
      }
      return hits.slice(0, 5);
    },
  },
  {
    // Moodle Pty Ltd's trademark policy states that the word may not appear in the name of a
    // product or app. A product name that embeds a third-party mark is a distribution blocker,
    // not a style question — the finding names the mark that was found.
    id: 'readiness.legal.trademark-in-product-name', area: 'legal', severity: 'high', category: 'quality',
    title: 'Product name embeds a third-party trademark', framework: 'Trademark policy of the mark owner',
    remediation: 'Rename the product (neutral name plus "for <product>"), or obtain written permission; keep descriptive use only.',
    run: (ctx) => {
      const MARKS = ['moodle', 'anki', 'obsidian', 'notion', 'todoist', 'spotify', 'slack'];
      const names = new Set();
      const add = (value) => { if (typeof value === 'string' && value.trim()) names.add(value.trim()); };
      const pkg = ctx.json('package.json');
      add(pkg?.name);
      add(pkg?.productName);
      for (const candidate of ['app.json', 'packages/mobile/app.json', 'packages/extension/manifest.json', 'manifest.json']) {
        const json = ctx.json(candidate);
        add(json?.expo?.name);
        add(json?.name);
      }
      const hits = [];
      for (const name of names) {
        for (const mark of MARKS) {
          if (new RegExp(`\\b${mark}\\b`, 'i').test(name)) {
            hits.push({ file: 'package.json', line: 1, evidence: `the product/package name "${name}" contains the trademark "${mark}"` });
          }
        }
      }
      return hits.slice(0, 3);
    },
  },
  {
    id: 'readiness.legal.no-third-party-notices', area: 'legal', severity: 'medium', category: 'supply-chain',
    title: 'No third-party notices file', framework: 'Apache-2.0 §4(d) / MIT attribution',
    remediation: 'Generate NOTICE/THIRD-PARTY from the SBOM and keep it next to the artefact.',
    run: (ctx) => {
      const pkg = ctx.json('package.json');
      const deps = pkg ? Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) }) : [];
      if (!deps.length) return [];
      return ctx.find(/^(NOTICE|THIRD[-_ ]?PARTY[^/]*|LICENSES\.md)$/i) ? []
        : [{ file: 'NOTICE', line: 1, evidence: `${deps.length} declared dependencies, no NOTICE/THIRD-PARTY file` }];
    },
  },
  {
    id: 'readiness.legal.copyleft-dependency', area: 'legal', severity: 'medium', category: 'supply-chain',
    title: 'Possible copyleft dependency in a proprietary product', framework: 'Licence compatibility review',
    remediation: 'Confirm the obligation with the legal-compliance skill; isolate or replace the dependency.',
    run: (ctx) => {
      const pkg = ctx.json('package.json');
      if (!pkg) return [];
      const deps = Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) });
      const risky = deps.filter((d) => /^(gpl|agpl|sspl|mongodb|elasticsearch|ckeditor5|qt|mysql2?|readline-sync|ffmpeg-static)/i.test(d)
        || /(?:^|-)(?:gpl|agpl)(?:-|$)/i.test(d));
      return risky.slice(0, 5).map((d) => ({ file: 'package.json', line: 1, confidence: 'suspected',
        evidence: `dependency ${d} may carry a copyleft or non-commercial obligation` }));
    },
  },
  {
    id: 'readiness.legal.no-copyright-holder', area: 'legal', severity: 'low', category: 'quality',
    title: 'Licence file has no copyright holder', framework: 'Berne Convention attribution',
    remediation: 'State the copyright holder and year in LICENSE.',
    run: (ctx) => {
      const f = ctx.find(/^LICEN[CS]E[^/]*$/i);
      if (!f) return [];
      const text = ctx.read(f) ?? '';
      return /copyright|\(c\)|©/i.test(text) ? []
        : [{ file: f, line: 1, evidence: 'no copyright line in the licence file' }];
    },
  },

  // ------------------------------------------------------------------------ licensing
  {
    id: 'readiness.licensing.no-license-file', area: 'licensing', severity: 'high', category: 'quality',
    title: 'No licence file', framework: 'SPDX / OSI licence hygiene',
    remediation: 'Add LICENSE with a real SPDX identifier; never invent a licence.',
    run: (ctx) => (ctx.find(/^LICEN[CS]E[^/]*$/i) ? []
      : [{ file: 'LICENSE', line: 1, evidence: 'no LICENSE file at the repository root' }]),
  },
  {
    id: 'readiness.licensing.no-spdx-field', area: 'licensing', severity: 'medium', category: 'quality',
    title: 'Manifest declares no SPDX licence', framework: 'SPDX licence expressions',
    remediation: 'Set `"license"` to a valid SPDX identifier (or `UNLICENSED` for a private product).',
    run: (ctx) => {
      const pkg = ctx.json('package.json');
      if (!pkg) return [];
      if (typeof pkg.license === 'string' && pkg.license.trim()) return [];
      if (pkg.license || pkg.licenses) return [];
      return [{ file: 'package.json', line: 1, evidence: 'no `license` field' }];
    },
  },
  {
    id: 'readiness.licensing.manifest-file-mismatch', area: 'licensing', severity: 'medium', category: 'quality',
    title: 'Declared licence disagrees with the licence file', framework: 'SPDX consistency',
    remediation: 'Make the manifest and LICENSE state the same licence.',
    run: (ctx) => {
      const pkg = ctx.json('package.json');
      const f = ctx.find(/^LICEN[CS]E[^/]*$/i);
      if (!pkg || !f || typeof pkg.license !== 'string') return [];
      const text = (ctx.read(f) ?? '').toLowerCase();
      const declared = pkg.license.toLowerCase();
      const known = { mit: 'permission is hereby granted, free of charge', 'apache-2.0': 'apache license', isc: 'isc license', 'bsd-3-clause': 'redistribution and use in source and binary forms', gpl: 'gnu general public license' };
      const signature = Object.entries(known).find(([k]) => declared.includes(k))?.[1];
      if (!signature) return [];
      return text.includes(signature) ? []
        : [{ file: f, line: 1, evidence: `manifest says ${pkg.license}, licence text does not look like it` }];
    },
  },
  {
    id: 'readiness.licensing.unlicensed-binary-assets', area: 'licensing', severity: 'low', category: 'quality',
    title: 'Binary assets without provenance', framework: 'Asset licensing review',
    remediation: 'Record the source and licence of each shipped font/image in the notices file.',
    run: (ctx) => {
      const assets = ctx.findAll(/\.(woff2?|ttf|otf|png|jpe?g|svg|gif|mp3|mp4)$/i).filter((f) => !/node_modules\//.test(f));
      if (!assets.length) return [];
      const documented = /font|icon|asset|image|bildmaterial/i.test(ctx.docText());
      return documented ? [] : [{ file: assets[0], line: 1, evidence: `${assets.length} binary asset(s), no provenance documented` }];
    },
  },
];

// ------------------------------------------------------------------- rule helpers

/** Compliance artefacts may sit at the root or under docs/ — both are normal layouts. */
function findDoc(ctx, re) {
  // The rule's pattern is written against a file *name* (`^SECURITY\.md$`), so match the
  // basename and accept the file wherever a documentation artefact normally lives.
  const matches = (f) => re.test(f.split('/').pop());
  const files = ctx.files.filter((f) => f.split('/').length <= 3 && !/^node_modules\//.test(f) && matches(f));
  files.sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b));
  return files[0] ?? null;
}

function allVersions(ctx) {
  const out = [];
  const pkg = ctx.json('package.json');
  if (pkg?.version) out.push({ file: 'package.json', version: pkg.version });
  // The browser extension ships on its own line (extension-vX.Y.Z), so its manifest is not
  // evidence about the product version; comparing them reported a drift that does not exist.
  for (const rel of ['packages/mobile/app.json', 'app.json', 'packages/desktop/package.json']) {
    const j = ctx.json(rel);
    const v = j?.expo?.version ?? j?.version;
    if (v) out.push({ file: rel, version: v });
  }
  return out;
}

function versionOf(ctx) {
  const v = allVersions(ctx).find((x) => x.version);
  return v?.version ?? null;
}

export const ctx_pkgPath = (ctx) => (ctx.json('package.json') ? 'package.json' : (allVersions(ctx)[0]?.file ?? 'package.json'));

/** Run the catalogue, optionally restricted to one area. */
export function runReadiness(ctx, { areas = null } = {}) {
  const findings = [];
  let checked = 0;
  for (const rule of RULES) {
    if (areas && !areas.includes(rule.area)) continue;
    checked++;
    let hits = [];
    try {
      hits = rule.run(ctx) ?? [];
    } catch (err) {
      findings.push({
        rule: 'readiness.internal.check-error', area: rule.area, category: 'quality',
        severity: 'info', confidence: 'confirmed', file: '', line: 1,
        title: `Check failed to run: ${rule.id}`, evidence: String(err?.message ?? err).slice(0, 200),
        framework: '', remediation: 'Report this as a skill defect.',
      });
      continue;
    }
    for (const hit of hits) {
      findings.push({
        rule: rule.id,
        area: rule.area,
        category: hit.category ?? rule.category,
        severity: hit.severity ?? rule.severity,
        confidence: hit.confidence ?? rule.confidence ?? 'confirmed',
        file: hit.file ?? '',
        line: hit.line ?? 1,
        title: hit.title ?? rule.title,
        evidence: clip(hit.evidence ?? '', 300),
        framework: rule.framework,
        remediation: rule.remediation,
      });
    }
  }
  return { findings, checked };
}

/** Stable identity: PRC-<area>-<hash of rule+file+evidence>, independent of line drift. */
export function findingId(project, f) {
  const code = AREAS[f.area] ?? 'GEN';
  return `PRC-${code}-${sha(`${project}|${f.rule}|${f.file}|${f.evidence ?? ''}`.toLowerCase(), 8)}`;
}

export function normalize(project, f) {
  const out = {
    id: null,
    project,
    area: f.area ?? 'release',
    category: f.category ?? 'quality',
    rule: f.rule,
    severity: ['critical', 'high', 'medium', 'low', 'info'].includes(f.severity) ? f.severity : 'medium',
    confidence: ['confirmed', 'suspected', 'false-positive'].includes(f.confidence) ? f.confidence : 'confirmed',
    title: clip(f.title ?? f.rule, 200),
    file: String(f.file ?? '').replace(/\\/g, '/'),
    line: Number.isFinite(f.line) ? f.line : 1,
    // A finding may quote the very line that holds the defect; a credential must never be
    // reproduced in a report, so the shared redactor runs before the clip.
    evidence: clip(redact(String(f.evidence ?? '')), 300),
    framework: f.framework ?? '',
    remediation: f.remediation ?? '',
    status: f.status ?? 'open',
    source: 'prc',
  };
  out.id = findingId(project, out);
  return out;
}

export function dedupe(findings) {
  const map = new Map();
  for (const f of findings) {
    const prev = map.get(f.id);
    if (!prev) { map.set(f.id, f); continue; }
    if ((SEVERITY_ORDER[f.severity] ?? 9) < (SEVERITY_ORDER[prev.severity] ?? 9)) map.set(f.id, f);
  }
  return [...map.values()].sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9)
    || a.area.localeCompare(b.area) || a.file.localeCompare(b.file) || a.line - b.line);
}

export function summarize(findings) {
  const bySeverity = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  const byArea = {};
  for (const f of findings) {
    bySeverity[f.severity] = (bySeverity[f.severity] ?? 0) + 1;
    byArea[f.area] = (byArea[f.area] ?? 0) + 1;
  }
  return { total: findings.length, open: findings.filter((f) => f.status === 'open').length, bySeverity, byArea };
}
