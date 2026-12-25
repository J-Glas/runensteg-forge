# Privacy Audit Playbook

Version 1.0 · Mandatory review steps for the privacy dimension.
Legal anchors: DSGVO, BDSG, TDDDG § 25. Methodology: SDM 3.1a (assurance
objectives) + LINDDUN PRO/GO + NIST Privacy Framework 1.0 + Privacy by
Design/Default (Art. 25). Every claim requires evidence (§ Risk Classification,
field 6).

## 1. Data inventory (mandatory)

Record for each data category:

| Field | Content |
|---|---|
| Category | e.g. course metadata, document text, academic results, credentials, usage events |
| Personal relevance | yes/no/possible (also indirect, e.g. student ID in a filename, instructor name) |
| Data subjects | users themselves, third parties (fellow students, teachers), employees |
| Source | user input, scraping/sync, import, derivation, third parties |
| Storage location | database, filesystem, browser storage, log, backup, cache, temp |
| Form | plaintext / encrypted / hashed / aggregated |
| Purpose | specific, not “operations” |
| Legal basis | Art. 6(1)(a)/(b)/(c)/(f) (+ § 26 BDSG, § 25 TDDDG) with rationale |
| Recipients | none / processor / third party / third country |
| Retention | duration + deletion mechanism + configuration location |
| Protection needs | normal / high (Art. 9, Art. 10, financial, health, location data) |

**Data flow diagram** (Markdown/Mermaid) per processing activity: source →
transport → storage → processing → recipient → deletion. Verify evidence from
code rather than copying documentation: routes, fetch calls, storage keys, log
statements, retention jobs, backup paths.

## 2. Mandatory checks (checklist)

**Lawfulness & purpose limitation**
- Name a viable legal basis for each purpose (consent only when voluntary,
  granular, withdrawable, documented).
- Purpose limitation: no reuse for model training/product improvement without a
  separate basis.
- Data minimization: every unneeded field is a finding.

**Transparency & rights (Art. 12–22)**
- Privacy notice present and consistent with actual behaviour (not generic text),
  accessible before use.
- Access, rectification, erasure, restriction, portability, objection: technically
  implementable? Where? Within what deadline?
- Consent management: granting/withdrawing equally easy, provable, no dark
  patterns, no preselection.

**Storage limitation & deletion**
- Justified retention period per category.
- Deletion concept: what is deleted when (including backups, caches, logs, AI
  histories)?
- Check deletion completeness (orphaned files, indexes, exports).

**Security (Art. 32, TOM)**
- Encryption at rest/in transit, key management, file permissions.
- Access control (roles, tokens, localhost binding, origin checks).
- Logs: no secrets, prompt/document contents, or plaintext PII.
- Explicitly identify backup/cloud sync paths (iCloud/OneDrive).

**Cookies / browser storage / end devices (§ 25 TDDDG)**
- Every storage key, cookie, cache, IndexedDB store: purpose, necessity, consent
  (only “strictly necessary” is exempt).
- Do not read cookies/keychain/third-party storage (check Chrome permissions).

**Telemetry**
- Does telemetry/analytics/crash reporting exist? Off by default? Opt-in?
  Recipients, data fields, retention, ability to disable.

**Third parties & transfers (Art. 28, 44 ff.)**
- Per recipient: role (controller/processor), DPA present (do not invent one —
  record “not evidenced”), subprocessors, location, transfer basis
  (adequacy/SCC/TIA), training use of data.
- AI providers separately: see § 4.

**DPIA screening (Art. 35 DSGVO, § 35 BDSG, DSK mandatory list)**
At least one criterion → assess and document the DPIA outcome: systematic extensive
evaluation/scoring · automated decision with legal effect · extensive monitoring
of publicly accessible areas · large-scale sensitive data (Art. 9/10) · new
technologies with high risk · processing of vulnerable persons (children,
employees, students) · innovative AI processing · processing not observable by
data subjects.

**Privacy by Design/Default**
- Secure defaults: opt-in rather than opt-out, minimal fields, local rather than
  cloud, redaction rather than full text.
- Unlinkability (SDM): purposes technically separated? Pseudonymization?

## 3. LINDDUN mapping (summary)

| Abbreviation | Threat | Review question |
|---|---|---|
| **L**inking | Linkability | Can datasets be combined across purposes (same IDs, timestamps, cross-device)? |
| **I**dentifying | Identifiability | Is one field (name, student ID, filename, IP) enough to identify someone? |
| **N**on-repudiation | Non-repudiation | Are unnecessarily incriminating records created about data subjects' actions? |
| **D**etecting | Detectability | Does the system reveal that a person uses it (network traffic, files, ports)? |
| **D**ata disclosure | Disclosure | Does data reach parties that do not need it (logs, crash reports, AI prompts, third parties)? |
| **U**nawareness | Unawareness | Does the user know what happens (transparency, defaults, hidden sends)? |
| **N**on-compliance | Non-compliance | Are purpose limitation, retention, rights, and transparency actually respected? |

Also create an attack tree per threat: goal → prerequisite → concrete code
weakness → countermeasure.

## 4. AI interfaces (mandatory, Policy § 5)

Check and document:
1. **Which fields** go to which provider (exactly, from the code)?
2. **Default state**: is nothing sent without user action?
3. **Per-provider opt-in** (not one global yes)?
4. **Redaction** (grades, names, student IDs, free text)? Can it be disabled?
5. **Provider retention** according to ToS; is training use excluded?
6. **Transfer basis** for third-country providers; subprocessors.
7. **Local alternative** available and documented (local-first, Ollama,
   deterministic fallback)?
8. **Prompts/responses in logs**? (must be off)
9. **Budget/cost limits** enforced locally?
10. **Withdrawal** of consent possible at any time, effective immediately?

Sending by default without opt-in is High/Critical regardless of data volume.

## 5. Evidence

- File:line for every send/storage location (`rg`/`grep` evidence).
- Runtime test where possible (local network capture, log output, request
  assertion in a test); otherwise record “not evidenced”.
- Counter-evidence: explaining why a suspicion is unfounded is also evidence.
