# domain gate — Endpunkte und Kosten (Stand 2026-11-26)

| TLD | Autoritative Quelle | Endpoint | „Verfügbar“-Beleg |
|---|---|---|---|
| .app | Google Registry | `https://pubapi.registry.google/rdap/domain/<d>` | HTTP 404 |
| .de | DENIC | RDAP `https://rdap.denic.de/domain/<d>` + WHOIS `whois.denic.de:43` (`-T dn,ace <d>`) | RDAP 404 **und** `Status: free` |
| .tech | Radix (via IANA-Bootstrap) | `https://rdap.org/domain/<d>` | HTTP 404 (Premium-Status beim Registrar bestätigen) |
| .ai | Identity Digital (nic.ai) | WHOIS `whois.nic.ai:43` | `Domain not found`; **„available for application via … Dropzone“ = PREMIUM/AFTERMARKET, nicht Standard** |
| .com/.net/.org/.io/.eu | via Bootstrap | `https://rdap.org/domain/<d>` | HTTP 404 (Kollisions-/Defensiv-Sicht) |

- DNS-NXDOMAIN beweist nichts; RDAP-404 beweist Nicht-Registrierung, nicht den Standardpreis.
- Registrar-Zweitquellen: Porkbun Pricing-API (öffentlich, `api.porkbun.com/api/json/v3/pricing/get`),
  INWX Preistabellen; .de hat nachweislich keine Premium-Stufe.
- Kosten-Profile (R-NAME-02-Evidenz, USD): .de 2,90/4,07 (IDEAL) · .app 8,75/14,93 (IDEAL) ·
  .tech 6,99/**50,98** Renewal (Promotion-Falle, ACCEPTABLE) · .ai 82,70/82,70,
  Mindestregistrierung 2 Jahre (HIGH_COST). .app erzwingt HTTPS (HSTS-Preload).
- Politeness: `DOMAIN_DELAY_MS=3000` gegen Rate-Limits des Bootstrap-Redirectors.
