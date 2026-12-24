# Security & Privacy Baseline (universal)

## Security floor
1. Secrets never in Git, logs, chat, docs or AI context. Pre-commit secret scan,
   fail-closed. Mock credentials in tests are built from joined strings so scanners
   do not flag false positives.
2. Least privilege everywhere: loopback-only local services, scoped OAuth
   (`drive.file`-style, per-app folders), minimal manifest permissions.
3. Secure defaults on every boundary: strict CSP (`script-src 'self'`, no inline),
   `frame-ancestors 'none'`, nosniff, no-referrer, HTTPS-only, safe URL validation
   for imported data.
4. Treat untrusted input as hostile: imported files/markdown/HTML get allowlist
   sanitizers; size caps prevent wedging; archive extraction blocks path traversal.
5. No custom cryptography. WebCrypto/audited libs; non-extractable keys where the
   platform supports them — and an honest statement of what that does NOT protect
   (same-origin XSS).
6. Threat model per release: enumerate surfaces (entry points, auth, storage,
   network), record findings with severity, fix or explicitly accept.

## Privacy floor
1. Data-flow inventory: every outbound destination, trigger and payload documented in
   a network-endpoints file derived from source; automated guards pin the allowlist.
2. Zero telemetry/analytics/error-reporting by default; adding any is a recorded
   decision with a documented payload.
3. No silent fallback to remote processing (especially AI): strictly local by
   default; third-party AI only opt-in, explicitly labelled "not local".
4. Synthetic canaries: privacy E2E injects a unique marker into user content and
   asserts it appears in NO outbound request. An encrypted upload is still an upload.
5. Browser storage is not a filesystem: request persistence, show quota honestly,
   never promise survival; user-controlled export is the recovery path.
6. Hosting necessarily processes some metadata (IP, accounts) — document it honestly;
   never claim "no personal data whatsoever".
7. GDPR: engineering practices (data map, minimization, export/delete rights,
   zero-knowledge ciphertext) are necessary but NOT legal advice — qualified review
   is a release gate for anything public.
