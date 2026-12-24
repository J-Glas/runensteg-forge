# IP-, Urheber- und Lizenz-Playbook

Version 1.0 · Rechtsanker: UrhG (insb. §§ 69a–69g, 44a, 44b, 51, 51a, 63, 13,
106, 108b), MarkenG (§§ 14, 23, 143), PatG (§ 142), GeschGehG (§§ 2–5, 23),
UWG (§§ 3, 4, 16), EU: RL 2009/24/EG (Software), RL (EU) 2016/943, DSM-RL
(Art. 3, 4, 17). Standards: REUSE 3.3, SPDX 3.0.1, CycloneDX 1.7,
ISO/IEC 5230:2020, ISO/IEC 18974:2023.

**Grundsätze**
- Fehlende Lizenzinformation ist **keine** Nutzungserlaubnis — sondern ein
  Finding (Lizenz unbekannt ⇒ kein Distributionsrecht).
- Copyright-Hinweise nie ohne nachgewiesene Grundlage entfernen oder ändern.
- Keine Lizenzinhaber, Lizenztexte oder Genehmigungen erfinden.
- Unklare Herkunft ⇒ `Unknown / Requires Legal Review` mit Beleg des
  Prüfversuchs (Datei, Suche, Hash).

## 1. Codebase-Inventar

| Prüfung | Vorgehen | Typisches Finding |
|---|---|---|
| Eigener vs. fremder Code | Header, Copyright-Zeilen, REUSE-Tags, Commit-Historie, Stilvergleich | Fremdcode ohne Lizenz |
| Kopierte Fragmente (Stack Overflow, Blogs, andere Repos) | auffällige Kommentare, URLs, identische Strukturen, Hash-Vergleich | Lizenz-/Attributionspflicht unerfüllt |
| KI-generierter Code | Dokumentation des Werkzeugs/Modells; Nutzungsbedingungen des Anbieters (Rechteübertragung, Output-Policy) | unklare Rechtekette, keine Urheberrechtsfähigkeit angenommener Schutz |
| Vendored/forcierte Abhängigkeiten | `vendor/`, `third_party/`, eingebettete Minified-Dateien | Lizenztext/NOTICE fehlt, Copyleft eingeschleppt |
| Generierte Artefakte | Build-Output, Lockfiles, generierte Icons/Fonts | Herkunft/Rechtekette der Generatoren ungeklärt |
| Test- und Trainingsdaten | Fixtures, Screenshots, Kursinhalte | fremde Inhalte ohne Erlaubnis; Persistenz von PII |

## 2. Lizenzen & Kompatibilität

1. **Erfassen:** Lizenz je Komponente (SPDX-Identifier), Version, Quelle,
   Direkt-/Transitivabhängigkeit, Distributionsweg (mitgeliefert? nur Build?).
   Werkzeuge: `pnpm licenses list`, `syft`, `reuse lint`.
2. **Klassifizieren:** permissiv (MIT/BSD/Apache-2.0/ISC) · schwach Copyleft
   (LGPL/MPL/EPL) · stark Copyleft (GPL/AGPL) · unklar/proprietär/keine.
3. **Kompatibilität** gegen den tatsächlichen Distributionsbaum prüfen:
   - AGPL/SSPL/„Commons Clause"/Nicht-kommerziell im ausgelieferten Bundle →
     **Critical**, Distribution blockiert, bis ersetzt oder Quellcodeangebot
     rechtlich geklärt.
   - GPL im Bundle → Quellcodebereitstellung + Lizenztext + Änderungshinweis
     erforderlich; bei Verweigerung Distribution blockieren.
   - LGPL dynamisch gelinkt → zulässig, aber Relink-Möglichkeit dokumentieren.
   - Apache-2.0 → NOTICE-Weitergabe, Patentklausel beachten.
   - Dual-Lizenz (z. B. `MIT OR GPL-3.0-or-later`) → gewählte Option
     dokumentieren und im NOTICE nennen.
4. **Pflichten abarbeiten:** Lizenztexte beilegen, NOTICE/THIRD_PARTY_NOTICES,
   Attribution (auch CC-BY-Inhalte wie caniuse-lite), Quellcodeangebot,
   Änderungskennzeichnung, keine zusätzlichen Einschränkungen.

## 3. Assets

Bei einem Produktnamen die Nachweise aus `brand-naming-clearance` im privaten Prüfbericht referenzieren. Die Herkunft eines Logos im Asset-Inventar und die Rechte am verwendeten Namen getrennt nachweisen. Vor Beta- oder kommerzieller Nutzung den passenden Prüfbereich von `BRAND_AND_TRADEMARK_CLEARANCE` dokumentieren.

Für **jedes** ausgelieferte Asset (Bild, Icon, Font, Audio, Video, Modell,
Sound): Herkunft, Lizenz, Beleg (Kaufbeleg, URL, Tool/Prompt), Bearbeitung,
Weitergaberecht. Fehlt der Beleg: Finding + Ersatz durch Eigen-/KI-Asset
dokumentieren (KI-Herkunft ebenfalls dokumentieren; Schutzfähigkeit nicht
unterstellen). Keine Google-Fonts-/CDN-Einbindung ohne Prüfung (Transfer +
Lizenz). Markenlogos Dritter nicht einbetten.

## 4. Marken und Produktnamen

- Nominative Benutzung für Interoperabilität ist enger als „beschreibend".
- Produktname mit fremder Marke (z. B. „<Fremdmarke> Bridge") → Verwechslungs-
  /Offizialitätsrisiko: `Unknown/High`, nur juristisch entscheidbar.
  Handlungsoptionen dokumentieren: Umbenennung, Zusatz „inoffiziell",
  Trademark-Policy des Inhabers prüfen.
- Keine Logos, keine Trade-Dress-Annäherung, keine Endorsement-Andeutung.
- Quellen für Markenrecherche: DPMA-Register, EUIPO eSearch, WIPO Global Brand
  Database (Ergebnis als Beleg mit Datum festhalten).

## 5. Patente und Geschäftsgeheimnisse

- Patentrisiko nicht „wegprüfen": Recherchehinweis dokumentieren
  (Technologie, Jurisdiktion, Empfehlung: professionelle Recherche).
- Geschäftsgeheimnisse: keine fremden vertraulichen Informationen im Repo
  (Kunden-, Arbeitgeber-, NDA-Inhalte); Reverse Engineering nur im Rahmen von
  § 69d/§ 69e UrhG und § 3 GeschGehG; Clean-Room-Dokumentation.
- Kein Mitnehmen von Code aus früheren Arbeitgeberprojekten (Rechtekette).

## 6. SBOM & Nachweise

- SBOM als CycloneDX 1.7 (JSON) je Release erzeugen (`tools/sbom.mjs`),
  Komponenten mit `name`, `version`, `purl`, `licenses`, `supplier`,
  Abhängigkeitskanten, `metadata.timestamp`; CISA-2026-Mindestelemente prüfen.
- Lizenzinventar als Tabelle (SPDX-ID, Komponente, Version, Distributions-
  relevanz, Pflicht, erfüllt?).
- `reuse lint`-Ergebnis als Beleg für Datei-für-Datei-Kennzeichnung.

## 7. Wiederkehrende Fehlannahmen

| Annahme | Realität |
|---|---|
| „Kein LICENSE im Repo = frei nutzbar" | Gegenteil: ohne Lizenz keine Rechte. |
| „Auf GitHub öffentlich = Open Source" | Öffentlich ≠ lizenziert. |
| „Nur Dev-Dependency, also egal" | Kommt es ins Bundle (Bundler/Minifier, `dist`), zählt es. |
| „MIT heißt alles erlaubt" | Lizenztext + Copyright muss mitgeliefert werden. |
| „KI-generiert = frei von Rechten Dritter" | Output kann fremde Rechte verletzen; Schutzfähigkeit unklar. |
| „Attribution reicht in der README" | Bei Distribution muss sie den Empfänger erreichen (NOTICE/About-Dialog). |
