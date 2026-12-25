# Legal Sources Registry (Germany / EU) — Legal & Compliance

Verification date: **2026-11-25**, checked against EUR-Lex, gesetze-im-internet.de,
recht.bundesgesetzblatt.de, BSI, and BfDI. None of this is legal advice.
Recheck after 180 days before citing (legal developments, omnibus procedure).

## 0. Applicability review (always first)

1. **Role** — controller (Art. 4 no. 7 DSGVO)? processor (Art. 28)? manufacturer
   of a product with digital elements (CRA)? provider/operator of an AI system (AI
   Act)? digital services provider (DDG)? open-source steward (CRA recitals)?
   employer (§ 26 BDSG)? consumer or business (§ 13/§ 14 BGB)?
2. **Territorial** — establishment in the EU (Art. 3(1) DSGVO) or market location
   principle (Art. 3(2) DSGVO, “offering services to Union citizens”)? exports to
   third countries (Art. 44 ff. DSGVO)?
3. **Material** — product, service, AI system, cloud service, website/app, consumer
   product with accessibility obligations?
4. **Temporal** — in force / applicable / future application (with date). Future
   obligations are “upcoming”, not “violated”.
5. **Exceptions** — microenterprises (BFSG § 3(3), CRA recitals for FOSS, NIS2
   size thresholds), purely private/hobby use, research.

## 1. EU law

| Instrument | Provision | In force | Applicable from | Status 2026-11-25 | Software relevance | Confidence |
|---|---|---|---|---|---|---|
| DSGVO | Regulation (EU) 2016/679 (CELEX 32016R0679) | 24.05.2016 | 25.05.2018 | in force, unchanged; Procedural Regulation (EU) 2025/2518 from 02.04.2027; “Data Omnibus” **not** adopted | Art. 5/6 legal basis, 12–22 data subject rights, 25 PbD/default, 28 DPA, 30 records, 32 TOM, 35 DPIA, 44 ff. transfers | high |
| AI Act | Regulation (EU) 2024/1689 (CELEX 32024R1689), amended by Regulation (EU) 2026/1744 (“AI Omnibus”, in force 27.07.2026) | 01.08.2024 | phased: 02.02.2025 Ch. I–II (incl. Art. 4 AI literacy) · 02.08.2025 Ch. III § 4, Ch. V (GPAI), VII, XII · **02.12.2026** new prohibitions Art. 5(1)(ba),(bb), Art. 5(1a),(1b), Art. 50(2) labeling · **02.12.2027** Annex III high-risk (Art. 6(2)) · **02.08.2028** Art. 6(1)/Annex I | in force, partially applicable; Art. 6(5) guidelines still draft (unconfirmed) | risk class, transparency (Art. 50), GPAI documentation, high-risk QMS/conformity (Art. 11, 43), Art. 99 fines up to €35m/7% | high (dates), medium (guidelines) |
| Cyber Resilience Act | Regulation (EU) 2024/2847 (CELEX 32024R2847) | 10.12.2024 | **11.12.2027**; Art. 14 reporting obligations **11.09.2026**; Ch. IV (notified bodies) 11.06.2026 | in force; reporting obligations already applicable; harmonized standards in progress | secure-by-design, vulnerability management, SBOM, 24h/72h/14-day reporting, CE | high |
| Data Act | Regulation (EU) 2023/2854 (CELEX 32023R2854) | 11.01.2024 | **12.09.2025**; Art. 3(1) for products placed on the market after 12.09.2026; Ch. IV legacy contracts 12.09.2027 | in force, applicable | data access/portability, cloud switching (Ch. VI); generally **not applicable** to purely local apps (document why!) | high |
| NIS2 | Directive (EU) 2022/2555 (CELEX 32022L2555) | 16.01.2023 | transposition by 17.10.2024, measures from 18.10.2024 | deadline passed; German transposition in force (below) | risk management Art. 21, reporting Art. 23, supply chain | high |
| Product Liability Directive | Directive (EU) 2024/2853 (CELEX 32024L2853) | 08.12.2024 | transposition by **09.12.2026**; old Directive 85/374 repealed from 09.12.2026 | adopted; German transposition enacted (below) | **software is a “product”** (Art. 4(1)), including SaaS; AI providers treated as manufacturers (recital 13); FOSS partly outside scope; update obligation relevant | high |
| European Accessibility Act | Directive (EU) 2019/882 (CELEX 32019L0882) | 28.06.2019 | transposition by 28.06.2022; **applicable from 28.06.2025**; transitional services until 28.06.2030 | in force, applicable | accessibility for e-commerce, banking, e-communications, e-books, terminals | high |
| Trade Secrets Directive | Directive (EU) 2016/943 | 05.07.2016 | 09.06.2018 | implemented in Germany via GeschGehG | reverse engineering, know-how leakage | high |

## 2. German law

| Instrument | Provision | In force | Status 2026-11-25 | Software relevance | Confidence |
|---|---|---|---|---|---|
| BDSG | BDSG 2018, last amended by Art. 3 G of 03.07.2026 (BGBl. 2026 I no. 199) | 25.05.2018 | in force | § 26 employee data, § 35 deletion, § 38 DPO, § 4 video surveillance, §§ 22–25 processing for other purposes/disclosure, §§ 30–32 scoring/information, § 42 criminal, § 43 administrative offences. **Note:** video surveillance is § 4 BDSG (not §§ 22–25); § 31 BDSG was removed (scoring now § 30). | high |
| TDDDG (formerly TTDSG) | Telecommunications-Digital Services-Data Protection Act, last amended by Art. 3 G of 10.03.2026 (BGBl. 2026 I no. 64) | 01.12.2021 | in force; **§ 25 materially unchanged** | storing/accessing end-device information only with clear, informed consent (DSGVO standard); exceptions: transmission, strictly necessary service; § 26 consent management services; §§ 27/28 fines/criminal liability | high |
| DDG | Digital Services Act of 06.05.2024 (BGBl. 2024 I no. 149), last amended by Art. 1 G of 12.05.2026 (BGBl. 2026 I no. 138) | 14.05.2024 | in force; replaces TMG and NetzDG regime | national DSA enforcement: hosting/platform obligations, notice-and-action, Art. 14 DSA; generally not applicable to pure end-user apps (document why) | high |
| UrhG | UrhG of 09.09.1965, last amended by Art. 2 G of 26.05.2026 (BGBl. 2026 I no. 157) | 1966 | in force | §§ 69a–69g software (protection, § 69d decompilation, § 69e reverse engineering for interoperability), § 44a transient copying, § 44b TDM + reservation of rights, §§ 51/51a quotation/pastiche, § 63 source attribution, § 13 author identification, §§ 106/108b criminal liability | high |
| MarkenG | last amended by Art. 2 G of 22.10.2026 (BGBl. 2026 I no. 322) | — | in force | product name, marking, § 14 likelihood of confusion, § 23 referential use, § 143 criminal liability | high |
| PatG | last amended by Art. 13 G of 20.05.2026 (BGBl. 2026 I no. 152) | — | in force | software patents (technical contribution), § 142 criminal liability, research obligation before product launch | high |
| UWG | last amended by Art. 6 G of 22.10.2026 (BGBl. 2026 I no. 322) | — | in force | § 3 unfair practices, § 4 competitor protection, § 16 unlawful advertising; **§ 17 UWG repealed** (trade secret betrayal now § 23 GeschGehG) | high |
| GeschGehG | G of 18.04.2019 (BGBl. I p. 466) | 01.01.2019 | in force | § 2 definition, § 3 permitted acts (reverse engineering of a lawfully obtained product), § 4 prohibitions, § 5 exceptions, § 23 criminal liability | high |
| BGB | last amended by Art. 6 G of 23.07.2026 (BGBl. 2026 I no. 226) | — | in force | §§ 433/434 sale incl. digital products, § 535 rental (SaaS classification is case law, not statutory — check before claiming), §§ 611a/631, §§ 305–310 standard terms control, §§ 327 ff. consumer contracts for digital products | high (provisions), medium (SaaS classification) |
| BFSG | Accessibility Strengthening Act of 16.07.2021, last amended by Art. 32 G of 06.05.2024 | **28.06.2025** | in force | § 1(2) products (consumer hardware/OS, payment terminals incl. software), § 1(3) services (e-commerce, banking, e-communications, e-books, passenger transport); **§ 3(3): no obligation for microenterprises providing services** (<10 staff, ≤ €2m) — products not exempt | high |
| ProdHaftG (new) | G modernizing product liability law of 22.10.2026 (BGBl. 2026 I no. 321) | **09.12.2026** | **enacted, not yet in force** | software expressly a product; missing security updates relevant; new section numbering not yet confirmed on official websites | high (enactment/date), medium (details) |
| BSIG / NIS2 transposition | NIS2 Implementation Act of 02.12.2025 (BGBl. 2025 I no. 301), last amended by Art. 8 G of 22.10.2026 (BGBl. 2026 I no. 318) | **06.12.2025**, without transitional periods | **in force** | registration, risk management, reporting (24h/72h/1 month), management liability, fines; check size/sector thresholds | high |

## 3. Administrative offences and criminal provisions (relevant to developers)

| Provision | Scope |
|---|---|
| § 202a StGB (data interception), § 202b (interception), § 303a (data alteration), § 269 (forging evidentiary data) | scraping, bypassing authentication, unauthorized access |
| § 106 UrhG, § 108b UrhG (circumventing technical protection), § 108 UrhG | commercial unauthorized exploitation |
| § 143 MarkenG, § 142 PatG | commercial infringement |
| § 23 GeschGehG | trade secret violations (replaces § 17 UWG) |
| § 42 BDSG (criminal), § 43 BDSG (fines); Art. 83 DSGVO (€10m/2% or €20m/4%) | data protection |
| §§ 27, 28 TDDDG | end-device access |
| Art. 99 AI Act (up to €35m/7%), Art. 64 CRA, Art. 40 Data Act, BSIG fines | market surveillance |

## 4. Dates in the next 24 months (as of 2026-11-25)

- **02.12.2026** — AI Act: new prohibitions (Art. 5(1)(ba),(bb), 5(1a),(1b));
  Art. 50(2) labeling for legacy systems.
- **09.12.2026** — new ProdHaftG in force; Product Liability Directive transposition
  deadline.
- **02.04.2027** — DSGVO Procedural Regulation (EU) 2025/2518 applicable.
- **11.12.2027** — CRA main applicability (CE, secure-by-design, update obligations).
- **02.12.2027** — AI Act Annex III high-risk (including education).
- **12.09.2027** — Data Act Ch. IV for legacy contracts.
- **02.08.2028** — AI Act Annex I high-risk.
- Ongoing: BSIG/NIS2 (since 06.12.2025), BFSG (since 28.06.2025), Data Act (since
  12.09.2025), CRA reporting obligations (since 11.09.2026).
- Watch: Data Omnibus (DSGVO/ePrivacy) — do **not** plan for it as current law;
  CRA harmonized standards; AI Act Art. 6(5) guidelines.

## 5. Non-EU (international publication only)

| Jurisdiction | Instrument | Core point |
|---|---|---|
| USA | CCPA/CPRA (California), DMCA § 1201, FTC Act § 5 | consumer rights, anti-circumvention, unfair practices; check state privacy laws individually |
| UK | UK GDPR + DPA 2018, CDPA 1988 | separate regime after Brexit; EU adequacy decision is time-limited — check |
| Third-country transfer | Art. 44 ff. DSGVO: adequacy decision (Art. 45), SCC (Art. 46(2)(c)), TIA | document transfer impact assessment; Schrems II case law |
