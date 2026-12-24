# Risk Classification — Findings, Stufen, Pflichtfelder

Version 1.0. Jedes Compliance-Finding folgt diesem Schema, unabhängig vom
Framework. Schema dient dem Legal Risk Register (`templates/RISK-REGISTER.md`).

## Stufen

| Stufe | Bedeutung | Typische Folge |
|---|---|---|
| **Critical** | Rechtsverstoß mit Sanktions-, Straf- oder Existenzrisiko; irreversible Offenlegung personenbezogener Daten; Lizenzverstoß, der die Distribution rechtlich unmöglich macht. | Blockiert öffentliche Veröffentlichung; sofortige Eskalation (juristische Prüfung); ggf. Isolierung/Rollback. |
| **High** | Klare Pflichtverletzung oder hohes Drittland-/Copyleft-/Markenrisiko; fehlende Pflichtinformation. | Blockiert Release des betroffenen Distributionswegs, bis behoben oder dokumentiert entschieden. |
| **Medium** | Pflicht mit Ermessens-/Konkretisierungsspielraum, unscharfer Scope oder mehrere kleine Lücken mit Summenwirkung. | Vor Release beheben oder mit Restrisiko + Frist dokumentieren. |
| **Low** | Formfehler, fehlende Quellenangabe ohne Rechtsfolge, Härtungspotenzial. | Backlog, gebündelt beheben. |
| **Informational** | Beobachtung, künftige Pflicht, kein Handlungsbedarf heute. | Registereintrag mit Datum der Wirksamkeit. |
| **Unknown / Requires Legal Review** | Sachverhalt oder Normlage nicht abschließend bewertbar (fehlende Herkunft, auslegungsbedürftig, Patentfrage, Markenähnlichkeit). | Als offenes Risiko führen, Verantwortlicher „Eigentümer/juristische Prüfung", Gate-Entscheidung dokumentieren. |

Kein Finding darf ohne Stufe bleiben. „Nicht prüfbar" ist **keine** Stufe
„konform".

## Pflichtfelder je Finding

1. `ID` — stabil, z. B. `LR-001` (Legal Risk 001).
2. `Titel` — ein Satz, konkret.
3. `Beschreibung` — was ist der Sachverhalt, ohne Bewertung.
4. `Betroffene Dateien/Komponenten` — Pfade, Module, Konfigurationen, Verträge.
5. `Rechtsgrundlage / Framework-Referenz` — Norm (Artikel/§ + Gesetz) oder
   Framework + **Version**.
6. `Belege` — Datei:Zeile, Scanlauf, Laufzeitbeobachtung, Vertragsklausel,
   Screenshot; ohne Beleg kein Finding.
7. `Risikobewertung` — Stufe (oben).
8. `Eintrittswahrscheinlichkeit` — niedrig/mittel/hoch + Begründung
   (technisch erreichbar? ausgelöst durch Nutzer, Dritte, Update?).
9. `Potenzielle Auswirkung` — personell, finanziell (Ordnungsrahmen), reputativ,
   operativ.
10. `Empfohlene Maßnahme` — prüfbar formuliert.
11. `Technische Umsetzung` — konkrete Änderung (Datei, Konfiguration, Default).
12. `Validierung` — wie die Wirksamkeit belegt wurde (Test, Lauf, Scan, Diff).
13. `Verbleibendes Restrisiko` — was bleibt, abschätzbar beschrieben.
14. `Konfidenz` — hoch/mittel/niedrig, mit Grund (z. B. „Normlage
    auslegungsbedürftig", „Herkunft nicht belegbar").

## Bewertungsregeln

- **Risiko = Eintrittswahrscheinlichkeit × Auswirkung**, nicht „Aufwand, das
  zu beheben".
- **Summenwirkung** mehrerer Low-Findings kann ein Medium/High ergeben
  (z. B. mehrere fehlende Attributions).
- **Automatisierte Scans** erzeugen Belege für Kategorie 1 (Policy § 10), nie
  eine Gesamtfreigabe.
- **Nachweislast**: Wer „konform" behauptet, nennt Beleg + Datum; wer keine
  Belege hat, schreibt `Unknown`.
- **Künftige Pflichten** erhalten Stufe „Informational" mit
  `wirksam ab <Datum>` — nicht „High, weil irgendwann Pflicht".
- **Restrisiko** wird immer formuliert, auch wenn es „kein erkennbares" heißt.

## Beispielhafte Zuordnung

| Sachverhalt | Stufe | Begründung |
|---|---|---|
| Cloud-KI-Anbieter in Drittland ohne Adequacy/SCC, Empfang von Metadaten mit Personenbezug | High–Critical | Art. 44 ff. DSGVO; Abhilfe: lokal/opt-in mit SCC + TIA oder Providerwechsel |
| Keine LICENSE-Datei im Distributionsbaum | High | Ohne Lizenz keine Nutzungserlaubnis; Distribution angreifbar |
| GPL/AGPL im ausgelieferten Bundle ohne Quellcodeangebot | Critical | Copyleft-Verletzung; Distribution blockiert |
| Produktname enthält fremde eingetragene Marke | Unknown/High | Verwechslungsgefahr; nur juristisch entscheidbar |
| Fehlender Copyright-Hinweis in einer Quelldatei | Low | Formfehler; REUSE/Attribution |
| Telemetrie-SDK ohne opt-in | High | Art. 25/§ 25 TDDDG, Transparenz |
| Asset ohne belegte Herkunft (Foto/Stock) | Unknown | Eigentumsfrage offen |
