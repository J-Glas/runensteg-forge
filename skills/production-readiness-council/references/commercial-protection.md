# Commercial protection

The question is not "is this code secure" (that is `engineering-health-audit`) but "what have we
shipped that gives away the product or the customer relationship".

## What the checks cover

- **Credentials in the client.** A shipped bundle is public. `commercial.secret-in-client-bundle`
  matches provider-shaped literals (`sk-…`, `AIza…`, `ghp_…`, `xox…`) in dashboard, extension and
  mobile sources as `critical`. The gitleaks integration covers the rest of the working tree. Both
  are redacted in every artefact.
- **Entitlement decided on the client.** `commercial.entitlement-client-side-only` flags a paid flag
  assigned in client code; a server round-trip (`/api/entitlement`) is the shape that passes.
- **No integrity boundary.** `commercial.no-integrity-boundary` fires when there is no CSP, no
  extension CSP and no security headers, so a tampered or injected client cannot be detected.
- **Undisclosed telemetry.** `commercial.telemetry-without-disclosure` requires a documented
  disclosure plus an opt-out.

## What it cannot prove

That a licence key cannot be bypassed (client checks are advisory by nature; the real control is
server-side validation of a signed entitlement), that an update channel is trustworthy beyond the
presence of a verification step, or that a trademark, patent or trade secret is protected. Those
need a threat model and the council review, not a regex. Say so instead of implying otherwise.
