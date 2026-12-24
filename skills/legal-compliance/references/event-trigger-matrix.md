# Event-Trigger-Matrix — wann welche Prüftiefe

Version 1.0 · Kurzform von Policy § 6. Auswertung **vor** der Handlung.
Kein Trigger ⇒ keine Prüfung, keine Dokumentation, kein Token-Verbrauch.

Tiefen: **L** leicht (Regel, Minuten) · **V** vertieft (betroffene Dimension,
Playbook-Abschnitt) · **F** vollständig (Gesamtaudit + Artefakt-Update).

| Ereignis | Tiefe | Dimension | Pflichtartefakt-Update |
|---|---|---|---|
| Kommentar, Formatierung, Testfix ohne Logikänderung | L | — | — |
| Refactoring ohne Datenfluss-/Lizenzänderung | L | — | — |
| Neue Dependency | V | IP/Lizenz + Supply-Chain (`osv-scanner`) | Lizenzinventar, NOTICE, SBOM |
| Dependency-Upgrade (Major) | V | IP + Security | SBOM |
| Neue externe API / Integration / SDK | V | Contract + Privacy | Risikoregister, `PRIVACY.md` |
| Neue Datenfelder / DB-Schema | V | Privacy | Dateninventar |
| Neue Logs/Telemetrie/Analytics | V | Privacy + TDDDG § 25 | `PRIVACY.md`, TOM |
| Neue Cookies / Browser-Storage-Keys | V | Privacy (TDDDG § 25) | `PRIVACY.md` |
| Neue Assets (Bild/Icon/Font/Modell/Fixture) | V | IP | Asset-Provenance |
| Änderung an Auth/Session/Zugriffskontrolle | V (min. L2-Council) | Security + Privacy | TOM, `SECURITY.md` |
| Neue KI-Funktion / Provider-Wechsel | V (min. L2) | Privacy (KI-Grenzflächen) + AI Act + Contract | Risikoregister, `PRIVACY.md` |
| Cloud-/Sync-Integration, Backup-Pfad in Cloud | V | Privacy + Transfers | `PRIVACY.md`, TOM |
| Reverse-Engineering-Aufgabe | V | IP + GeschGehG | Risikoregister |
| Neue Zielgruppe / neuer Markt / neue Jurisdiktion | V–F | Regulatory + Consumer | `COMPLIANCE.md` |
| Namens-/Branding-Änderung | V | Marken | Risikoregister |
| Öffentlicher Release / Store-Einreichung | F | alle | alle |
| Repo-Sichtbarkeitswechsel (private→public) | F | alle | alle |
| Kommerzialisierung / Preis / Vertrag | F | Consumer + Contract + Regulatory | `COMPLIANCE.md` |
| Verdacht auf Datenabfluss, Lizenz- oder Markenverstoß | F | alle | Incident-Eintrag |
| Neuer Rechtsrahmen mit Anwendungsdatum | L (Register) / V (Umsetzung) | Regulatory | `COMPLIANCE.md` |

## Git-Kopplung

- **Vor Commit:** L — nur offensichtliche Verstöße (Secrets, große Assets,
  fremde Lizenztexte ohne NOTICE).
- **Vor Push (privat):** L/V — Register aktualisieren, kein Gate.
- **Vor Push (öffentlich) / Release:** F bei offenen Critical/High in Lizenz,
  Datenschutz oder Sicherheit → Push/Release zurückhalten, Arbeit lokal
  fortsetzen, Restrisiko dokumentieren.
- **Vor Branch-Integration:** V — Delta der Findings seit Verzweigung.
