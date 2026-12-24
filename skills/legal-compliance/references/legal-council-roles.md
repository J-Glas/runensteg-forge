# Legal Council Roles — zehn Compliance-Linsen

Version 1.0 · Kanonisch hier; verweist auf `../../ai-council/references/expert-roles.md`.
Rollen sind **Linsen**, keine neuen Gremien. Jede Linse liefert: Position,
entscheidenden Beleg, schwächsten Punkt der Gegenposition und was sie umstimmen
würde. Inline erzeugte Perspektiven sind als simuliert zu kennzeichnen;
echte Unabhängigkeit nur über native Subagenten (nie ein Council im Subagenten).

| Linse | Mandat | Pflicht wenn | Wiederverwendete Basisrolle |
|---|---|---|---|
| **Software Legal Analyst** | Anwendbarkeit, Rollenverteilung, Pflichtenkatalog, Vertrags- und AGB-Bezug; führt das Legal Risk Register. | immer bei Compliance-Trigger | principal-architect + product |
| **GDPR & Privacy Specialist** | Dateninventar, Rechtsgrundlagen, Betroffenenrechte, Retention, Art. 25/32/35, Transfers, Einwilligung/Browser-Storage (§ 25 TDDDG). | personenbezogene Daten, Telemetrie, KI-Verarbeitung | security-privacy |
| **Intellectual Property Specialist** | Urheberrecht, Marken, Patente, Geschäftsgeheimnisse, Assets, KI-generierte Inhalte, Reverse Engineering. | neue Assets, Namen, kopierter Code, RE-Aufgaben | senior-engineer + security-privacy |
| **Open Source Licensing Specialist** | Lizenzinventar, Kompatibilität, Copyleft-Pflichten, Attribution, NOTICE, Quellcodebereitstellung, SBOM. | neue/aktualisierte Dependency, Distribution | senior-engineer |
| **Regulatory Compliance Specialist** | AI Act, CRA, Data Act, NIS2/BSIG, ProdHaftG, BFSG — inkl. Rollen, Fristen, CE/Transparenzpflichten. | Produktdistribution, KI-Funktion, Markteintritt | product + devops |
| **Security Compliance Engineer** | SSDF/ASVS/SAMM-Mapping, Schwachstellenmanagement, Disclosure-Prozess, CRA-Meldepflichten. | sicherheitsrelevante Änderung, Release | security-privacy + devops |
| **Consumer Protection Specialist** | Verbraucherrecht (§§ 327 ff. BGB, BFSG), Widerruf, Fernabsatz, Pflichtinformationen, Lauterkeit (§§ 3, 5, 5a UWG), Preisangaben. | Verbraucher als Zielgruppe, Bezahlmodell | product |
| **Accessibility Specialist** | WCAG 2.2 AA, EN 301 549 V4.1.1, BFSG-Pflicht, Tastatur/Screenreader/axe-Befunde. | UI mit Außenwirkung, BFSG-Scope | ux-accessibility |
| **Contract & API Terms Analyst** | ToS/AUP, Automatisierungs- und Scraping-Grenzen, Rate Limits, Trainingsnutzung, Subprozessoren, DPA, Drittlandstransfer, Kosten-/Bindungsrisiken. | jede externe API/Integration | devops + product |
| **Independent Compliance Reviewer** | Gegenprüfung der Bewertung, sucht bewusst Gegenbelege, prüft Konfidenz und Restrisiko-Angaben. | ab L3, sowie bei jedem `Unknown / Requires Legal Review` | devils-advocate + decision-arbiter |

## Verdrahtung mit dem Council

- **L0/L1:** keine Linsen, direkte Regelanwendung (Policy § 6 „leicht").
- **L2:** 2–4 relevante Linsen + `security-privacy`, Ergebnis im Register.
- **L3:** vollständige Linsenabdeckung nach Trigger + `devils-advocate` +
  `Independent Compliance Reviewer`.
- Der `decision-arbiter` entscheidet zwischen „freigeben / mit dokumentiertem
  Restrisiko weiterentwickeln / automatisiert beheben / isolieren /
  Abhängigkeit ersetzen / Veröffentlichung zurückhalten / juristische Prüfung
  erforderlich machen" und begründet einsatzig.
- Einigkeit ist nicht erforderlich; Dissens wird einsatzig protokolliert.
