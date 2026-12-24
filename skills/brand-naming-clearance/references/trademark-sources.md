# trademark sources — Register-Zugänge (ehrlich klassifizieren)

**Automatisiert nutzbar (getaktet, WAF-respektierend):**

- TMview-API `POST https://www.tmdn.org/tmview/api/search/results?translate=true`,
  Body `{"basicSearch": "<name>", "page": 1, "pageSize": 100}` — umfasst DE/EM/WO/US/GB +
  viele weitere Offices; DE-Abdeckung belegt (VOLKSWAGEN AG, App-Nr. 398001855).
  **WAF-empfindlich:** nach einer Burst-Phase blockt die Web-Application-Firewall die
  Quell-IP stundenlang; Blockaden dokumentieren (SOURCE_REJECTED_BY_WAF), nicht umgehen;
  Politeness ≥ 1,8 s zwischen Calls, Backoff bei HTML-Antwort.

**Interaktiv (Eigentümer, ~1–2 h für die Finalisten):**

- DPMAregister `https://register.dpma.de` → Marke/Basissuche (JS/AJAX; keine stabile
  öffentliche API). Suchfelder: Schreibung exakt + Ähnlichkeit; mit Variantenliste aus
  `variants.mjs` arbeiten.
- TMview-Web-UI `https://www.tmdn.org/tmview/` → Ähnlichkeitssuche DE+EM+WO.
- EUIPO eSearch `https://euipo.europa.eu/eSearch/` · WIPO Global Brand DB
  `https://branddb.wipo.int` (altcha) · Madrid Monitor · USPTO Trademark Search ·
  UKIPO (Captcha) · Swissreg · CIPO · IP Australia.

**Klassifikationsdisziplin:** NO_MATERIAL_MATCH_FOUND nur nach tatsächlich ausgeführter
Suche; sonst SOURCE_NOT_ACCESSIBLE / SOURCE_CHALLENGED / SOURCE_REJECTED_BY_WAF /
SEARCH_NOT_EXECUTED. Kontrollnamen verwenden, um 404-/Challenge-Verhalten zu validieren.
