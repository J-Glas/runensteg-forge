---
name: brand-naming-clearance
description: Reproducible brand naming, domain availability and preliminary trademark clearance for software products. Defines the three-stage BRAND_AND_TRADEMARK_CLEARANCE gate (internal working name, closed-beta brand, public commercial brand), the evidence rules (authoritative registry data, documented screening scope, no invented results) and the boundary between internal rebranding work and public brand activation. Use when a product name is selected, changed or published, when domain or mailbox or package namespaces are claimed, or when a rebranding decision needs documented legal and naming evidence.
---

# Brand-Naming & Trademark-Clearance — kanonischer Workflow

Reproduzierbare Markenfindung, Domain-Verfügbarkeitsprüfung und markenrechtliche
Vorabklärung für Software-Produkte. Das Gate **BRAND_AND_TRADEMARK_CLEARANCE**
unterscheidet drei Stufen und blockiert gezielt:

| Stufe | Bedeutung | Gate-Anforderung |
|---|---|---|
| **INTERNAL_WORKING_NAME** | interner Projektname, nie öffentlich sichtbar | kein Clearance nötig; keine Veröffentlichung des Namens in Stores/Website |
| **CLOSED_BETA_BRAND** | Name erscheint bei Beta-Testern (Listings, Installer, E-Mails) | harte Domain-Gates bestanden + Kollisions-Screening ohne materialen Befund + dokumentierte Restrisiken |
| **PUBLIC_COMMERCIAL_BRAND** | öffentliche Vermarktung, Store-Publish, Werbung | CLOSEDBETA-Anforderungen **plus** interaktive Register-Kollaboration (DPMAregister/TMview/WIPO, Variantenliste) **plus** vorzugsweise angemeldete/angemeldete Marke |

**Regel:** Entwicklung wird durch ein offenes Public-Gate nie unnötig blockiert; öffentliche
Markenschaltung wird durch unvollständige Recherche nie freigegeben. Eine hohe
Marketing-Punktzahl darf keine gefallene Rechts-/Domain-Gate kompensieren.

## Wann laden

- Ein Produkt braucht einen ersten öffentlichen Namen (Arbeitstitel trägt Fremdmarke oder ist generisch).
- Vor Domain-Kauf, Markenanmeldung, Store-Listing oder Rebranding.
- Revalidation früherer Finalisten (Domains sind first-come-first-served).

## Grenzen (immer)

KI-Einschätzungen sind keine Rechtsberatung. „LOW_PRELIMINARY“ gilt nur für den
abgeschlossenen Screening-Scope; amtliche Register-Kollaboration und professionelle
Prüfung bleiben Eigentümer-/Anwaltsschritte. Nichts kaufen/registrieren ohne Eigentümer;
Kandidaten nicht veröffentlichen; keine Anti-Bot-Mechanismen umgehen — CAPTCHA/WAF/
Proof-of-Work werden als SOURCE_CHALLENGED/SOURCE_REJECTED_BY_WAF dokumentiert,
nie als „keine Treffer“.

## Ablauf (Trichter, deterministisch wo möglich)

1. **GENERIEREN** (~100–200 Kandidaten, Strategie-Familien, jede mit Rationale — kein Silben-Zufall).
2. **NORMALISIEREN/SCREENEN** — `scripts/screen.mjs` (+ eigene Kandidatendatei via `CANDIDATES_FILE`):
   ASCII, Länge, Verbotsmuster (X+AI/GPT/Hub/…), Negative-Substrings, Phonetik-Warnungen
   (Kölner Phonetik, Double Metaphone), bekannte Marken.
3. **DOMAIN-GATE (hart)** — `scripts/domains.mjs "<liste>"`:
   RDAP (.app→pubapi.registry.google, .de→rdap.denic.de, .tech→rdap.org) +
   WHOIS port 43 (.de→whois.denic.de „Status: free“, .ai→whois.nic.ai) +
   Supplementär-TLDs (com/net/org/io/eu) mit `--supplementary` und `DOMAIN_DELAY_MS=3000`.
   ≥1 verifizierbare Pflicht-Domain (.app/.de/.tech/.ai) ist harte Mindestbedingung;
   .tech/.ai Preise sind Premium-verdächtig bis zur Registrar-Bestätigung.
4. **KOLLISIONS-SCREENING** — Multi-Engine-Suche je Kandidat (quotiert, +software/app/company/
   trademark/marke/GmbH/GitHub), Firmenregister-Spiegel, App-Store-Spiegel, Paket-Registries;
   `scripts/trademarks.mjs` für die offizielle TMview-API (DE/EM/WO/US/GB/…; WAF-freundlich
   getaktet, Blockaden dokumentieren).
5. **NACHBARSCHAFT (adversarial)** — `scripts/variants.mjs "<finalisten>"` liefert
   1-Edit-Phonetik-Nachbarschaft + Kölner-Codes; High-Risk-Varianten explizit nachsuchen
   (das findet reale Konflikte: z. B. Noscova→Noskova, libessa→Libresse).
6. **BEWERTEN** — `scripts/score.mjs` mit gewichteten Subscores + Gates
   (30 Recht/20 Domain/15 Distinktivität/10 Merkbarkeit/10 International/5 Erweiterung/5 SEO/5 Ökosystem;
   Gates: DOMAIN, MATERIAL_TRADEMARK_CONFLICT, EXISTING_SOFTWARE_BRAND, DISTINCTIVENESS,
   THIRD_PARTY_RIGHTS, LINGUISTIC_RISK, RESEARCH_COMPLETENESS, EVIDENCE_INTEGRITY).
7. **RE-VERIFIZIEREN** — Finalisten-Domains unmittelbar vor der Empfehlung erneut prüfen.
8. **DOKUMENTIEREN** — `templates/decision-report.md`, Evidenz je Kandidat nach
   `templates/candidate-evidence.json`; Klassifikationen NEVER als
   NO_MATERIAL_MATCH_FOUND ausgeben, wenn die Quelle nicht zugänglich war.

## Evidenz-Quellen

- `references/clearance-playbook.md` — Trichter, Gates, Scoring, Eliminierungs-Gründe.
- `references/domain-gate.md` — RDAP/WHOIS-Endpoints, Registrar-Zweitquellen, Kosten-Profile.
- `references/trademark-sources.md` — Register-Zugänge + interaktive Kollaborations-Anleitung.
- `scripts/` — deterministisch, reine Node-Stdlib, ohne Abhängigkeiten.

Bindet die Legal-&-Compliance-Policy ein (`skill://ai-council` → legal-compliance-governance);
bei Compliance-Triggern gilt die Legal-Linse als Pflicht (Council ≥ L2).

## Release evidence

Production Readiness Council evaluates BRAND_AND_TRADEMARK_CLEARANCE. Internal work can proceed. A closed beta needs a reviewed first-party identity and a review of the actual tester-facing surfaces and rights for that scope. Paid early access and public commercial activation require the full review. Asset provenance continues through the existing asset-ip-compliance gate.

For activation run the PRC audit with `--brand-scope closed-beta` or `--brand-scope public-commercial`, the exact `--brand-name` and `--brand-evidence` pointing at a private JSON decision file. An internal-only audit can use `--brand-scope internal-working`. A decision file uses the following fields.

| Field | Meaning |
| --- | --- |
| scope, candidate | Exact scope and candidate assessed |
| reviewedAt, validUntil | ISO-8601 instants set by the reviewer to document revalidation |
| ownerApproved | Boolean reflecting actual approval of the specified use |
| legalRisk | LOW_PRELIMINARY for the assessed scope |
| reportFile, reportSha256 | Relative file and SHA-256 binding this decision to the private evidence report |
| checks | Object keyed by required check identifier, each with status and an evidenceRef pointing to the section or record in the report |

Beta checks are `thirdPartyRights`, `testerFacingSurfaces` and `evidenceIntegrity`. Commercial checks are `domain`, `trademarkConflicts`, `softwareConflicts`, `distinctiveness`, `thirdPartyRights`, `linguisticRisk`, `researchCompleteness` and `evidenceIntegrity`. The checks record review of the underlying source observations. An automated decision-file check can establish integrity and completeness of the attestation fields. The substantive review remains the responsibility of the reviewer.

Retain all evidence locally. A decision file is created only when a real decision exists. Domain purchases, filings, publication and rebranding require separate authorization.
