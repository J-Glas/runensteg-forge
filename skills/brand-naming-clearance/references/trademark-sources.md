# Trademark sources — registry access (classified honestly)

**Automated use (rate-limited, WAF-respecting):**

- TMview API `POST https://www.tmdn.org/tmview/api/search/results?translate=true`,
  body `{"basicSearch": "<name>", "page": 1, "pageSize": 100}` — covers DE/EM/WO/US/GB +
  many other offices; DE coverage is evidenced (VOLKSWAGEN AG, app. no. 398001855).
  **WAF-sensitive:** after a burst phase, the web application firewall blocks the
  source IP for hours; document blocks (SOURCE_REJECTED_BY_WAF), do not bypass them;
  politeness ≥ 1.8 s between calls, back off on HTML responses.

**Interactive (owner, ~1–2 h for finalists):**

- DPMAregister `https://register.dpma.de` → mark/basic search (JS/AJAX; no stable
  public API). Search fields: exact spelling + similarity; use the variant list
  from `variants.mjs`.
- TMview web UI `https://www.tmdn.org/tmview/` → similarity search DE+EM+WO.
- EUIPO eSearch `https://euipo.europa.eu/eSearch/` · WIPO Global Brand DB
  `https://branddb.wipo.int` (altcha) · Madrid Monitor · USPTO Trademark Search ·
  UKIPO (Captcha) · Swissreg · CIPO · IP Australia.

**Classification discipline:** NO_MATERIAL_MATCH_FOUND only after an actual search;
otherwise SOURCE_NOT_ACCESSIBLE / SOURCE_CHALLENGED / SOURCE_REJECTED_BY_WAF /
SEARCH_NOT_EXECUTED. Use control names to validate 404/challenge behaviour.
