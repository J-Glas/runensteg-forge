# Rechtsquellen-Registry (Deutschland / EU) — Legal & Compliance

Verifikationsstand: **2026-11-25**, geprüft gegen EUR-Lex, gesetze-im-internet.de,
recht.bundesgesetzblatt.de, BSI, BfDI. Nichts hiervon ist Rechtsberatung.
Vor Zitierung nach 180 Tagen erneut prüfen (Rechtsentwicklung, Omnibus-Verfahren).

## 0. Anwendbarkeitsprüfung (immer zuerst)

1. **Rolle** — Verantwortlicher (Art. 4 Nr. 7 DSGVO)? Auftragsverarbeiter
   (Art. 28)? Hersteller eines Produkts mit digitalen Elementen (CRA)?
   Anbieter/Betreiber eines KI-Systems (AI Act)? Anbieter digitaler Dienste
   (DDG)? Open-Source-Steward (CRA-Erwägungsgründe)? Arbeitgeber (§ 26 BDSG)?
   Verbraucher oder Unternehmer (§ 13/§ 14 BGB)?
2. **Territorial** — Niederlassung in der EU (Art. 3 Abs. 1 DSGVO) oder
   Marktortprinzip (Art. 3 Abs. 2 DSGVO, „Angebot von Diensten an
   Unionsbürger")? Export in Drittländer (Art. 44 ff. DSGVO)?
3. **Sachlich** — Produkt, Dienst, KI-System, Cloud-Dienst, Website/App,
   Verbraucherprodukt mit Barrierefreiheitspflicht?
4. **Zeitlich** — In Kraft / anwendbar / künftig anwendbar (mit Datum).
   Künftige Pflichten sind „bevorstehend", nicht „verletzt".
5. **Ausnahmen** — Kleinunternehmen (BFSG § 3 Abs. 3, CRA-Erwägungsgründe für
   FOSS, NIS2-Größenschwellen), rein private/hobbyistische Nutzung,
   Forschung.

## 1. EU-Recht

| Instrument | Norm | In Kraft | Anwendbar ab | Status 2026-11-25 | Software-Relevanz | Konfidenz |
|---|---|---|---|---|---|---|
| DSGVO | VO (EU) 2016/679 (CELEX 32016R0679) | 24.05.2016 | 25.05.2018 | in Kraft, unverändert; Verfahrens-VO (EU) 2025/2518 ab 02.04.2027; „Data Omnibus" **nicht** beschlossen | Art. 5/6 Rechtsgrundlage, 12–22 Betroffenenrechte, 25 PbD/Default, 28 AVV, 30 VVT, 32 TOM, 35 DSFA, 44 ff. Transfers | hoch |
| AI Act | VO (EU) 2024/1689 (CELEX 32024R1689), geänd. durch VO (EU) 2026/1744 („AI Omnibus", in Kraft 27.07.2026) | 01.08.2024 | gestaffelt: 02.02.2025 Kap. I–II (inkl. Art. 4 KI-Kompetenz) · 02.08.2025 Kap. III § 4, Kap. V (GPAI), VII, XII · **02.12.2026** neue Verbote Art. 5(1)(ba),(bb), Art. 5(1a),(1b), Art. 50(2) Kennzeichnung · **02.12.2027** Annex-III-Hochrisiko (Art. 6(2)) · **02.08.2028** Art. 6(1)/Annex I | in Kraft, teilweise anwendbar; Art.-6(5)-Leitlinien noch Entwurf (nicht bestätigt) | Risikoklasse, Transparenz (Art. 50), GPAI-Doku, Hochrisiko-QMS/Konformität (Art. 11, 43), Art. 99 Bußgelder bis 35 Mio./7 % | hoch (Daten), mittel (Leitlinien) |
| Cyber Resilience Act | VO (EU) 2024/2847 (CELEX 32024R2847) | 10.12.2024 | **11.12.2027**; Meldepflichten Art. 14 **11.09.2026**; Kap. IV (notifizierte Stellen) 11.06.2026 | in Kraft; Meldepflichten bereits anwendbar; harmonisierte Normen in Arbeit | Secure-by-design, Schwachstellenmanagement, SBOM, 24h/72h/14-Tage-Meldung, CE | hoch |
| Data Act | VO (EU) 2023/2854 (CELEX 32023R2854) | 11.01.2024 | **12.09.2025**; Art. 3(1) für nach 12.09.2026 in Verkehr gebrachte Produkte; Kap. IV Altverträge 12.09.2027 | in Kraft, anwendbar | Datenzugang/-portabilität, Cloud-Wechsel (Kap. VI); für rein lokale Apps regelmäßig **nicht einschlägig** (begründen!) | hoch |
| NIS2 | RL (EU) 2022/2555 (CELEX 32022L2555) | 16.01.2023 | Umsetzung bis 17.10.2024, Maßnahmen ab 18.10.2024 | Frist verstrichen; DE-Umsetzung in Kraft (s. u.) | Risikomanagement Art. 21, Meldungen Art. 23, Lieferkette | hoch |
| Produkthaftungs-RL | RL (EU) 2024/2853 (CELEX 32024L2853) | 08.12.2024 | Umsetzung bis **09.12.2026**; alte RL 85/374 ab 09.12.2026 aufgehoben | beschlossen; DE-Umsetzung erlassen (s. u.) | **Software ist „Produkt"** (Art. 4 Abs. 1), SaaS eingeschlossen; KI-Anbieter wie Hersteller (ErwG 13); FOSS teilweise außerhalb; Update-Pflicht relevant | hoch |
| European Accessibility Act | RL (EU) 2019/882 (CELEX 32019L0882) | 28.06.2019 | Umsetzung bis 28.06.2022; **anwendbar ab 28.06.2025**; Dienstleistungen übergangsweise bis 28.06.2030 | in Kraft, anwendbar | Barrierefreiheit E-Commerce, Banking, E-Kommunikation, E-Books, Terminals | hoch |
| Geschäftsgeheimnis-RL | RL (EU) 2016/943 | 05.07.2016 | 09.06.2018 | in DE via GeschGehG | Reverse Engineering, Know-how-Abfluss | hoch |

## 2. Deutsches Recht

| Instrument | Norm | In Kraft | Status 2026-11-25 | Software-Relevanz | Konfidenz |
|---|---|---|---|---|---|
| BDSG | BDSG 2018, zuletzt geänd. durch Art. 3 G v. 03.07.2026 (BGBl. 2026 I Nr. 199) | 25.05.2018 | in Kraft | § 26 Beschäftigtendaten, § 35 Löschung, § 38 DSB, § 4 Videoüberwachung, §§ 22–25 Verarbeitung zu anderen Zwecken/Übermittlung, §§ 30–32 Scoring/Information, § 42 Straf-, § 43 Bußgeldvorschriften. **Hinweis:** Videoüberwachung ist § 4 BDSG (nicht §§ 22–25); § 31 BDSG weggefallen (Scoring nun § 30). | hoch |
| TDDDG (ex TTDSG) | Telekommunikation-Digitale-Dienste-Datenschutz-Gesetz, zuletzt geänd. Art. 3 G v. 10.03.2026 (BGBl. 2026 I Nr. 64) | 01.12.2021 | in Kraft; **§ 25 inhaltlich unverändert** | Speichern/Zugriff auf Endgeräteinformation nur mit klarer, umfassender Einwilligung (DSGVO-Maßstab); Ausnahmen: Übertragung, unbedingt erforderlicher Dienst; § 26 Consent-Management-Dienste; §§ 27/28 Bußgeld/Straf | hoch |
| DDG | Digitale-Dienste-Gesetz v. 06.05.2024 (BGBl. 2024 I Nr. 149), zuletzt geänd. Art. 1 G v. 12.05.2026 (BGBl. 2026 I Nr. 138) | 14.05.2024 | in Kraft; ersetzt TMG und NetzDG-Regime | DSA-Durchsetzung national: Hosting-/Plattformpflichten, Notice-and-Action, Art. 14 DSA; für reine Endnutzer-Apps meist nicht einschlägig (begründen) | hoch |
| UrhG | UrhG v. 09.09.1965, zuletzt geänd. Art. 2 G v. 26.05.2026 (BGBl. 2026 I Nr. 157) | 1966 | in Kraft | §§ 69a–69g Software (Schutz, § 69d Dekompilierung, § 69e Reverse Engineering zu Interoperabilität), § 44a flüchtige Vervielfältigung, § 44b TDM + Nutzungsvorbehalt, §§ 51/51a Zitat/Pastiche, § 63 Quellenangabe, § 13 Urheberbenennung, §§ 106/108b Straf | hoch |
| MarkenG | zuletzt geänd. Art. 2 G v. 22.10.2026 (BGBl. 2026 I Nr. 322) | — | in Kraft | Produktname, Kennzeichnung, § 14 Verwechslungsgefahr, § 23 Benutzung als Hinweis, § 143 Straf | hoch |
| PatG | zuletzt geänd. Art. 13 G v. 20.05.2026 (BGBl. 2026 I Nr. 152) | — | in Kraft | Softwarepatente (technischer Beitrag), § 142 Straf, Recherchepflicht vor Produktstart | hoch |
| UWG | zuletzt geänd. Art. 6 G v. 22.10.2026 (BGBl. 2026 I Nr. 322) | — | in Kraft | § 3 unlauter, § 4 Mitbewerberschutz, § 16 strafbare Werbung; **§ 17 UWG ist aufgehoben** (Verrat von Geschäftsgeheimnissen nun § 23 GeschGehG) | hoch |
| GeschGehG | G v. 18.04.2019 (BGBl. I S. 466) | 01.01.2019 | in Kraft | § 2 Definition, § 3 erlaubte Handlungen (Reverse Engineering eines rechtmäßig erlangten Produkts), § 4 Verbote, § 5 Ausnahmen, § 23 Straf | hoch |
| BGB | zuletzt geänd. Art. 6 G v. 23.07.2026 (BGBl. 2026 I Nr. 226) | — | in Kraft | §§ 433/434 Kauf inkl. digitaler Produkte, § 535 Miete (SaaS-Einordnung richterrechtlich, nicht gesetzlich — vor Aussage prüfen), §§ 611a/631, §§ 305–310 AGB-Kontrolle, §§ 327 ff. Verbraucherverträge über digitale Produkte | hoch (Normen), mittel (SaaS-Einordnung) |
| BFSG | Barrierefreiheitsstärkungsgesetz v. 16.07.2021, zuletzt geänd. Art. 32 G v. 06.05.2024 | **28.06.2025** | in Kraft | § 1 Abs. 2 Produkte (Verbraucher-Hardware/OS, SB-Terminals inkl. Software), § 1 Abs. 3 Dienstleistungen (E-Commerce, Banking, E-Kommunikation, E-Books, Personenverkehr); **§ 3 Abs. 3: keine Pflicht für Kleinstunternehmen bei Dienstleistungen** (<10 MA, ≤ 2 Mio. €) — Produkte nicht befreit | hoch |
| ProdHaftG (neu) | G. zur Modernisierung des Produkthaftungsrechts v. 22.10.2026 (BGBl. 2026 I Nr. 321) | **09.12.2026** | **erlassen, noch nicht in Kraft** | Software ausdrücklich Produkt; fehlende Sicherheitsupdates relevant; neue Paragraphenzählung im Internetauftritt noch nicht bestätigt | hoch (Erlass/Datum), mittel (Details) |
| BSIG / NIS2-Umsetzung | NIS-2-Umsetzungsgesetz v. 02.12.2025 (BGBl. 2025 I Nr. 301), zuletzt geänd. Art. 8 G v. 22.10.2026 (BGBl. 2026 I Nr. 318) | **06.12.2025**, ohne Übergangsfristen | **in Kraft** | Registrierung, Risikomanagement, Meldungen (24 h/72 h/1 Monat), Managementhaftung, Bußgelder; Größen-/Sektorschwellen prüfen | hoch |


## 3. Sanktions- und Strafnormen (fuer Entwickler relevant)

| Norm | Reichweite |
|---|---|
| § 202a StGB (Ausspähen von Daten), § 202b (Abfangen), § 303a (Datenveränderung), § 269 (Fälschung beweiserheblicher Daten) | Scraping, Umgehen von Authentifizierung, unautorisierte Zugriffe |
| § 106 UrhG, § 108b UrhG (Umgehung technischer Schutzmaßnahmen), § 108 UrhG | gewerbliche unerlaubte Verwertung |
| § 143 MarkenG, § 142 PatG | gewerbliche Verletzung |
| § 23 GeschGehG | Verletzung von Geschäftsgeheimnissen (ersetzt § 17 UWG) |
| § 42 BDSG (Straf), § 43 BDSG (Bußgeld); Art. 83 DSGVO (10 Mio./2 % bzw. 20 Mio./4 %) | Datenschutz |
| §§ 27, 28 TDDDG | Endgerätezugriff |
| Art. 99 AI Act (bis 35 Mio./7 %), Art. 64 CRA, Art. 40 Data Act, BSIG-Bußgeld | Marktüberwachung |

## 4. Termine der naechsten 24 Monate (Stand 2026-11-25)

- **02.12.2026** — AI Act: neue Verbote (Art. 5(1)(ba),(bb), 5(1a),(1b)); Art. 50(2)-Kennzeichnung fuer Bestandssysteme.
- **09.12.2026** — neues ProdHaftG in Kraft; Umsetzungsfrist der Produkthaftungs-RL.
- **02.04.2027** — DSGVO-Verfahrens-VO (EU) 2025/2518 anwendbar.
- **11.12.2027** — CRA Hauptanwendbarkeit (CE, Secure-by-design, Update-Pflichten).
- **02.12.2027** — AI Act Annex III Hochrisiko (inkl. Bildung).
- **12.09.2027** — Data Act Kap. IV fuer Altvertraege.
- **02.08.2028** — AI Act Annex I Hochrisiko.
- Dauerhaft: BSIG/NIS2 (seit 06.12.2025), BFSG (seit 28.06.2025), Data Act (seit 12.09.2025), CRA-Meldepflichten (seit 11.09.2026).
- Beobachten: Data-Omnibus (DSGVO/ePrivacy) — **nicht** als geltendes Recht planen; CRA-harmonisierte Normen; AI-Act-Leitlinien Art. 6(5).

## 5. Nicht-EU (nur bei internationaler Veroeffentlichung)

| Rechtsordnung | Instrument | Kernpunkt |
|---|---|---|
| USA | CCPA/CPRA (Kalifornien), DMCA § 1201, FTC Act § 5 | Verbraucherrechte, Anti-Umgehung, Lauterkeit; State-Privacy-Gesetze einzeln pruefen |
| UK | UK GDPR + DPA 2018, CDPA 1988 | eigenstaendiges Regime nach Brexit; EU-Angemessenheitsbeschluss befristet — pruefen |
| Drittlandtransfer | Art. 44 ff. DSGVO: Angemessenheitsbeschluss (Art. 45), SCC (Art. 46 Abs. 2 lit. c), TIA | Transfer-Folgenabschaetzung dokumentieren; Schrems-II-Rechtsprechung |
