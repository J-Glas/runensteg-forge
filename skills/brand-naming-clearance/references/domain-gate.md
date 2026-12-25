# Domain gate — endpoints and costs (as of 2026-11-26)

| TLD | Authoritative source | Endpoint | “Available” evidence |
|---|---|---|---|
| .app | Google Registry | `https://pubapi.registry.google/rdap/domain/<d>` | HTTP 404 |
| .de | DENIC | RDAP `https://rdap.denic.de/domain/<d>` + WHOIS `whois.denic.de:43` (`-T dn,ace <d>`) | RDAP 404 **and** `Status: free` |
| .tech | Radix (via IANA Bootstrap) | `https://rdap.org/domain/<d>` | HTTP 404 (confirm premium status with registrar) |
| .ai | Identity Digital (nic.ai) | WHOIS `whois.nic.ai:43` | `Domain not found`; **“available for application via … Dropzone” = PREMIUM/AFTERMARKET, not standard** |
| .com/.net/.org/.io/.eu | via Bootstrap | `https://rdap.org/domain/<d>` | HTTP 404 (collision/defensive view) |

- DNS NXDOMAIN proves nothing; RDAP 404 proves non-registration, not the standard
  price.
- Registrar secondary sources: Porkbun pricing API (public,
  `api.porkbun.com/api/json/v3/pricing/get`), INWX price tables; .de demonstrably has
  no premium tier.
- Cost profiles (R-NAME-02 evidence, USD): .de 2.90/4.07 (IDEAL) · .app 8.75/14.93
  (IDEAL) · .tech 6.99/**50.98** renewal (promotion trap, ACCEPTABLE) · .ai
  82.70/82.70, minimum two-year registration (HIGH_COST). .app enforces HTTPS
  (HSTS preload).
- Politeness: `DOMAIN_DELAY_MS=3000` to avoid rate limits from the bootstrap
  redirector.
