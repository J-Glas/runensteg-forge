# Privacy Audit Playbook

Version 1.0 · Verbindliche Prüfschritte für die Privacy-Dimension.
Rechtsanker: DSGVO, BDSG, TDDDG § 25. Methodik: SDM 3.1a
(Gewährleistungsziele) + LINDDUN PRO/GO + NIST Privacy Framework 1.0 +
Privacy by Design/Default (Art. 25).
Jede Aussage braucht einen Beleg (§ Risk Classification, Feld 6).

## 1. Dateninventar (Pflicht)

Je Datenkategorie erfassen:

| Feld | Inhalt |
|---|---|
| Kategorie | z. B. Kursmetadaten, Dokumenttext, Studienleistungen, Zugangsdaten, Nutzungsereignisse |
| Personenbezug | ja/nein/möglich (auch: indirekt, z. B. Matrikelnummer im Dateinamen, Dozierendenname) |
| Betroffene | Nutzer selbst, Dritte (Kommilitonen, Lehrende), Beschäftigte |
| Quelle | Nutzereingabe, Scraping/Sync, Import, Ableitung, Dritte |
| Speicherort | DB, Dateisystem, Browser-Storage, Log, Backup, Cache, Temp |
| Form | Klartext / verschlüsselt / gehasht / aggregiert |
| Zweck | konkret, nicht „Betrieb" |
| Rechtsgrundlage | Art. 6 Abs. 1 lit. a/b/c/f (+ § 26 BDSG, § 25 TDDDG) mit Begründung |
| Empfänger | keine / Auftragsverarbeiter / Dritte / Drittland |
| Aufbewahrung | Dauer + Löschmechanismus + Ort der Konfiguration |
| Schutzbedarf | normal / hoch (Art. 9, Art. 10, Finanz-, Gesundheits-, Standortdaten) |

**Datenflussdiagramm** (Markdown/Mermaid) je Verarbeitung: Quelle → Transport →
Speicher → Verarbeitung → Empfänger → Löschung. Belege aus Code prüfen, nicht
aus Doku übernehmen: Routen, Fetch-Aufrufe, Storage-Keys, Log-Statements,
Retention-Jobs, Backup-Pfade.

## 2. Pflichtprüfungen (Abhakliste)

**Rechtmäßigkeit & Zweckbindung**
- Rechtsgrundlage je Zweck benannt und tragfähig (Einwilligung nur wenn
  freiwillig, granular, widerruflich, dokumentiert).
- Zweckbindung: keine Weiterverwendung für Modelltraining/Produktverbesserung
  ohne eigene Grundlage.
- Datenminimierung: jedes Feld, das nicht gebraucht wird, ist ein Finding.

**Transparenz & Rechte (Art. 12–22)**
- Datenschutzhinweis vorhanden, deckungsgleich mit realem Verhalten
  (kein generischer Text), erreichbar vor Verwendung.
- Auskunft, Berichtigung, Löschung, Einschränkung, Portabilität, Widerspruch:
  technisch umsetzbar? Wo? Innerhalb welcher Frist?
- Einwilligungsverwaltung: Erteilung/Widerruf mit gleicher Leichtigkeit,
  Nachweisbarkeit, keine Dark Patterns, keine Vorauswahl.

**Speicherbegrenzung & Löschung**
- Aufbewahrungsfristen je Kategorie, begründet.
- Löschkonzept: Was löscht wann (auch Backups, Caches, Logs, KI-Verläufe)?
- Vollständigkeit der Löschung prüfen (verwaiste Dateien, Indizes, Exporte).

**Sicherheit (Art. 32, TOM)**
- Verschlüsselung at rest/in transit, Schlüsselverwaltung, Dateirechte.
- Zugriffskontrolle (Rollen, Tokens, Localhost-Bindung, Origin-Checks).
- Logs: keine Secrets, keine Prompt-/Dokumentinhalte, keine PII im Klartext.
- Backup-/Cloud-Sync-Pfade (iCloud/OneDrive) ausdrücklich benennen.

**Cookies / Browser-Storage / Endgerät (§ 25 TDDDG)**
- Jeder Storage-Key, Cookie, Cache, IndexedDB-Store: Zweck, Notwendigkeit,
  Einwilligung (nur „unbedingt erforderlich" ist einwilligungsfrei).
- Keine Cookies/Keychain/Fremd-Storage auslesen (Chrome-Permissions prüfen).

**Telemetrie**
- Existiert Telemetrie/Analytics/Crash-Reporting? Default aus? Opt-in?
  Empfänger, Datenfelder, Retention, Abschaltbarkeit.

**Dritte & Transfers (Art. 28, 44 ff.)**
- Je Empfänger: Rolle (Verantwortlicher/Auftragsverarbeiter), DPA vorhanden
  (nicht erfinden — „nicht belegt" dokumentieren), Subprozessoren, Ort,
  Transfergrundlage (Adequacy/SCC/TIA), Trainingsnutzung der Daten.
- KI-Anbieter gesondert: siehe § 4.

**DPIA-Screening (Art. 35 DSGVO, § 35 BDSG, DSK-Muss-Liste)**
Mindestens ein Kriterium → DSFA prüfen und Ergebnis dokumentieren:
systematische umfassende Bewertung/Scoring · automatisierte Entscheidung mit
Rechtswirkung · umfangreiche Überwachung öffentlich zugänglicher Bereiche ·
sensible Daten (Art. 9/10) in großem Umfang · Datenverarbeitung neuer
Technologien mit hohem Risiko · Verarbeitung schutzbedürftiger Personen
(Kinder, Beschäftigte, Studierende) · innovative KI-Verarbeitung ·
Unbeobachtbarkeit der Verarbeitung für Betroffene.

**Privacy by Design/Default**
- Sichere Defaults: Opt-in statt Opt-out, minimale Felder, lokal statt Cloud,
  Redaktion statt Volltext.
- Nicht-Verkettbarkeit (SDM): Zwecke technisch getrennt? Pseudonymisierung?

## 3. LINDDUN-Mapping (Kurzform)

| Kürzel | Bedrohung | Prüffrage |
|---|---|---|
| **L**inking | Verkettbarkeit | Lassen sich Datensätze zweckübergreifend zusammenführen (gleiche IDs, Zeitstempel, geräteübergreifend)? |
| **I**dentifying | Identifizierbarkeit | Reicht ein Feld (Name, Matrikelnummer, Dateiname, IP) zur Identifikation? |
| **N**on-repudiation | Nichtabstreitbarkeit | Entstehen unnötig belastbare Protokolle über Handlungen Betroffener? |
| **D**etecting | Erkennbarkeit | Verrät das System, ob eine Person es nutzt (Netzwerkverkehr, Dateien, Ports)? |
| **D**ata disclosure | Offenlegung | Gelangen Daten an Stellen, die sie nicht brauchen (Logs, Crashreports, KI-Prompts, Dritte)? |
| **U**nawareness | Unwissenheit | Weiß der Nutzer, was passiert (Transparenz, Defaults, versteckte Sends)? |
| **N**on-compliance | Nichteinhaltung | Werden Zweckbindung, Retention, Rechte, Transparenz tatsächlich eingehalten? |

Zusätzlich Angriffsbaum je Bedrohung: Ziel → Voraussetzung → konkrete
Schwachstelle im Code → Gegenmaßnahme.

## 4. KI-Grenzflächen (Pflicht, Policy § 5)

Prüfen und belegen:
1. **Welche Felder** gehen an welchen Anbieter (exakt, aus dem Code)?
2. **Default-Zustand**: ohne Nutzeraktion nichts gesendet?
3. **Opt-in je Provider** (nicht ein globales Ja)?
4. **Redaktion** (Grades, Namen, Matrikelnummern, Freitext)? Abschaltbar?
5. **Retention beim Anbieter** laut ToS; Trainingsnutzung ausgeschlossen?
6. **Transfer-Grundlage** für Drittland-Anbieter; Subprozessoren.
7. **Lokale Alternative** vorhanden und dokumentiert (Local-first, Ollama,
   deterministischer Fallback)?
8. **Prompts/Responses in Logs**? (müssen aus sein)
9. **Budget-/Kostengrenzen** lokal durchgesetzt?
10. **Widerruf** der Zustimmung jederzeit möglich, wirkt sofort?

Ein Default-Send ohne Opt-in ist High/Critical, unabhängig von der Datenmenge.

## 5. Nachweise

- Datei:Zeile für jede Sende-/Speicherstelle (`rg`/`grep`-Beleg).
- Laufzeittest, wenn möglich (Netzwerk-Mitschnitt lokal, Log-Ausgabe,
  Request-Assertion im Test), sonst „nicht belegt" notieren.
- Negativbeleg: Warum eine Vermutung nicht zutrifft, ist ebenfalls Evidenz.
