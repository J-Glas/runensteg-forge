# Third-Party API & Contract Compliance Playbook

Version 1.0 · Prüft Dienste, APIs, SDKs, Modelle und externe Integrationen auf
vertragliche und tatsächliche Zulässigkeit. Rechtsanker: BGB (§§ 305–310 AGB,
§§ 327 ff. digitale Produkte, §§ 535, 631), UWG (§§ 3, 4, 16), UrhG (§ 44b
TDM-Vorbehalt, §§ 69d/69e), DSGVO (Art. 28, 44 ff.), GeschGehG, AI Act
(Art. 25 bei Weiterverwendung als eigenes KI-System), CRA (Lieferkette).

**Ausgangsregel:** Technische Möglichkeit ≠ rechtliche/vertragliche Zulässigkeit.
ToS, AUP und API-Policies sind Vertragsbedingungen, keine Empfehlungen.

## 1. Inventar je Integration

| Feld | Inhalt |
|---|---|
| Dienst / API / SDK | Name, Version, Betreiber, Sitz, Konzernmutter |
| Zweck im Produkt | konkret, mit Codeverweis |
| Datenfluss | gesendete Felder, Richtung, Häufigkeit, Volumen |
| Personenbezug | ja/nein/möglich; besondere Kategorien |
| Vertragsbasis | ToS-Version + Datum, DPA/AVV (vorhanden? verlinkt? **nicht erfinden**), Enterprise-/Free-Tier-Unterschiede |
| Nutzungsgrenzen | kommerzielle Nutzung, Weitergabe, Automatisierung, Scraping, Rate Limits, Concurrent-Limits, Caching |
| Datenverwendung | Training mit Eingaben? Retention? Menschliche Einsicht? Subprozessoren? |
| Transfer | Land, Grundlage (Adequacy/SCC/TIA), Sub-Prozessoren |
| Kosten | Free-Tier-Grenzen, Preisänderungsrisiko, Abrechnung |
| Pflichten | Attribution, Branding-Regeln, „Powered by"-Anforderungen, Logo-Nutzung |
| Kündigung/Exit | Datenexport, Löschung, Lock-in |

## 2. Prüfpunkte mit typischen Fallen

**Nutzungsrechte & Grenzen**
- Kommerzielle Nutzung im Free-Tier oft untersagt oder an Bedingungen geknüpft.
- Weitergabe von API-Ergebnissen an Endnutzer teils limitiert.
- Automatisierung/Scraping: oft ausdrücklich verboten, auch wenn technisch
  trivial (relevant: Moodle-/Hochschul-Systeme, Ticket- und Shop-Systeme).
- Rate Limits: Verstoß = Vertragsverletzung + technisches Sperrrisiko; lokal
  durch Backoff/Budget begrenzen.
- Caching/Storing von Ergebnissen: häufig untersagt (z. B. bei Such-APIs).

**Datenverwendung**
- „Wir nutzen Ihre Daten zur Verbesserung unserer Dienste" = mögliche
  Trainingsnutzung; Opt-out prüfen und dokumentieren.
- Retention beim Anbieter (Tage/„so lange wie nötig") festhalten.
- Menschliche Review-Klauseln bei Freitext/Dokumenten beachten.

**Datenschutzvertraglich**
- AVV/DPA vorhanden? Wenn nicht belegbar: Finding (Art. 28 DSGVO), nicht
  einfach annehmen.
- Subprozessoren-Liste und Änderungsmechanismus (Widerspruchsrecht).
- Drittlandtransfer: Standardvertragsklauseln + Transfer Impact Assessment
  (TIA) mit Bewertung der Rechtslage im Zielland; bei fehlender Grundlage
  High/Critical.
- Rollenklarheit: Ist der Anbieter Verantwortlicher (eigene Zwecke) oder
  Auftragsverarbeiter? Bestimmt Pflichten und Informationsbedarf.

**KI-spezifisch**
- Werden Eingaben zum Training verwendet (Default vs. Opt-out)?
- Ist die Weiterverwendung als eigenes Produkt eine „wesentliche Änderung"
  i. S. d. AI Act (dann neue Anbieterrolle, Art. 25)?
- Transparenz: Nutzer muss erkennen, dass KI beteiligt ist (Art. 50 AI Act,
  sofern anwendbar).
- Keine Nutzung von Marken/Modellnamen in irreführender Weise (§§ 3, 5 UWG).

**Barrierefreiheit/Consumer**
- Embed-Widgets müssen WCAG 2.2 AA nicht verschlechtern.
- Verbraucherinformationen (Preise, Laufzeit, Kündigung) korrekt (§§ 312 ff.,
  327 ff. BGB, PAngV).

## 3. Bewertungsschema

Für jede Integration eine Zeile im Legal Risk Register mit:
`zulässig` · `zulässig mit Bedingungen (dokumentiert)` · `unzulässig →
Alternative` · `Unknown / Requires Legal Review`.
Bei „unklar": konkrete offene Frage + welche Quelle die Frage beantwortet
(ToS-Abschnitt, Anbieterauskunft, juristische Prüfung). Keine Behauptung
„ToS erlaubt das", ohne zitierte Klausel + Datum.

## 4. Bevorzugte technische Lösungen bei Konflikt

1. Lokale/offline Alternative (Local-first, Self-Hosting) — entfällt
   Transfer- und ToS-Risiko.
2. Anbieterwechsel zu einem mit klarer DPA/SCC und ohne Trainingsnutzung.
3. Funktion streichen statt Risiko tragen (Scope-Reduktion).
4. Opt-in + Datenminimierung + Redaktion, wenn Nutzen den Restrisikopreis
   rechtfertigt (Entscheidung dokumentieren, nicht stillschweigend).

## 5. Nachweise

ToS-/AUP-Auszug mit URL, Abschnitt, Abrufdatum; DPA-Verweis (oder „nicht
belegt"); Subprozessor-Seite; TIA-Notiz; Code-Beleg der Sendestelle.
