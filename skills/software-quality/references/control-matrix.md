# Gemeinsame Control-Matrix (Quality · Security · Legal · Git)

Version 1.0 · Eine Matrix statt vier Regelwerken. Jede Zeile: eine Anforderung,
eine Primärquelle, ein Beleg, ein Gate. Bereiche: `legal-compliance`
(Recht/Privacy/Lizenz), `software-quality` (Code/Security/Reliability),
`ai-council` (Entscheidung/Git).

| ID | Anforderung | Primärquelle (Version) | Beleg | Gate | Skill |
|---|---|---|---|---|---|
| QA-01 | Typen/Build fehlerfrei | Projektvertrag (`tsconfig`) | `pnpm typecheck` | L1+ | software-quality |
| QA-02 | Fachliche Tests für geänderte Logik | Test Pyramid | `pnpm test` | L1+ | software-quality |
| QA-03 | Testaussagekraft (Fehler würde rot) | Mutation/Fehlerinjektion | gezielte Mutation | L3 | software-quality |
| QA-04 | Keine zyklischen Importe | Evolutionary Architecture (Fitness Function) | `import-cycles.mjs` | L2+ | software-quality |
| QA-05 | Keine ungenutzten Abhängigkeiten | YAGNI/Dependency Hygiene | `knip` (konfiguriert) | L2 | software-quality |
| QA-06 | Duplikation unter Schwellwert | DRY (pragmatisch) | `jscpd` | L2 | software-quality |
| QA-07 | Fehlerbehandlung an jeder Grenze (Timeout, Fehlerpfad) | Reliability/SRE-Praxis | Code + Test | L2+ | software-quality |
| QA-08 | Nebenläufigkeit: keine Race/Deadlock in Kernpfaden | SRE/Reliability | Test/Review | L3 | software-quality |
| QA-09 | Performance gemessen, nicht geschätzt | ISO/IEC 25010 Performance | Messung | L3 | software-quality |
| QA-10 | Barrierefreiheit (WCAG 2.2 AA) | WCAG / EN 301 549 | axe-Tests | L2+ | software-quality |
| SEC-01 | Keine Secrets in Code/Historie | CWE-798, CodeGuard 1.x | gitleaks | L1+ | software-quality |
| SEC-02 | Eingaben validiert, Ausgaben kodiert | ASVS 5.0.0, CWE-20/79 | CodeGuard-Regeln, Review | L2+ | software-quality |
| SEC-03 | Parametrisierte Queries | CWE-89 | Review/Test | L2+ | software-quality |
| SEC-04 | Zugriffskontrolle an jeder Grenze, deny-by-default | ASVS, CWE-284/639 | Review/Test | L2+ | software-quality |
| SEC-05 | Moderne Kryptografie, keine Eigenbau-Krypto | ASVS, CWE-327 | CodeGuard 1-crypto | L2+ | software-quality |
| SEC-06 | Dependencies ohne bekannte CVEs (high/critical) | OSV/SSDF | osv-scanner, `pnpm audit` | L2+ | software-quality |
| SEC-07 | SBOM + Lizenzinventar aktuell | CRA-Vorbereitung, CycloneDX 1.7 | `compliance/` | Release | legal-compliance |
| SEC-08 | Keine öffentliche Exposition lokaler Dienste | Least Privilege | Manifest/Bind-Config | L2+ | software-quality |
| SEC-09 | KI/Tool-Grenzen: Prompt-Injection, Datensendung | OWASP GenAI | Review + `pii-flow-scan` | L2+ | software-quality + legal-compliance |
| LEG-01 | Lizenz-/Urheberrechtslage geklärt | UrhG, ISO/IEC 5230 | Lizenzinventar | Release | legal-compliance |
| LEG-02 | Datenschutz: Zweck, Rechtsgrundlage, Minimierung | DSGVO Art. 5/6/25 | Datenfluss-Inventar | Release | legal-compliance |
| LEG-03 | Drittlandtransfers dokumentiert | DSGVO Art. 44 ff. | `THIRD-PARTY-APIS.md` | Release | legal-compliance |
| LEG-04 | Doku deckungsgleich mit Verhalten | Art. 13 DSGVO, UWG § 5 | Diffs | Release | legal-compliance |
| GIT-01 | Atomare Commits, keine Sammelcommits | Git-Governance-Policy | `git log` | jeder Commit | ai-council |
| GIT-02 | Keine Secrets/Artefakte committet | Policy §7 | Review + gitleaks | jeder Commit | ai-council |
| GIT-03 | Öffentliche Veröffentlichung nur ohne offene Critical/High | Policy §13 | Risikoregister | Release | ai-council |
| AGT-01 | Kein unbelegter Erfolg (Build/Test-Behauptung ohne Lauf) | Policy §2 | Tool-Output | jede Antwort | ai-council |

## Regel gegen Redundanz

Ein Bedürfnis wird **einmal** einer Control-ID zugeordnet. Neue Frameworks
begründen keine neue Zeile, wenn eine bestehende ID die Anforderung schon
abdeckt; sie ergänzen höchstens die Quelle. Bei Konflikt zwischen Skills gilt:
Recht (LEG) > Security (SEC) > Qualität (QA) > Stil.
