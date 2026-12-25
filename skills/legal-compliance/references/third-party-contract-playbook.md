# Third-Party API & Contract Compliance Playbook

Version 1.0 · Reviews services, APIs, SDKs, models, and external integrations for
contractual and actual permissibility. Legal anchors: BGB (§§ 305–310 standard
terms, §§ 327 ff. digital products, §§ 535, 631), UWG (§§ 3, 4, 16), UrhG (§ 44b
TDM reservation, §§ 69d/69e), DSGVO (Art. 28, 44 ff.), GeschGehG, AI Act (Art. 25
when reused as one's own AI system), CRA (supply chain).

**Starting rule:** technical possibility ≠ legal/contractual permissibility. ToS,
AUP, and API policies are contract terms, not recommendations.

## 1. Inventory per integration

| Field | Content |
|---|---|
| Service / API / SDK | name, version, operator, registered office, parent company |
| Product purpose | specific, with code reference |
| Data flow | fields sent, direction, frequency, volume |
| Personal data | yes/no/possible; special categories |
| Contract basis | ToS version + date, DPA (present? linked? **do not invent**), enterprise/free-tier differences |
| Usage limits | commercial use, redistribution, automation, scraping, rate limits, concurrency limits, caching |
| Data use | training on inputs? retention? human access? subprocessors? |
| Transfer | country, basis (adequacy/SCC/TIA), subprocessors |
| Cost | free-tier limits, price-change risk, billing |
| Obligations | attribution, branding rules, “Powered by” requirements, logo use |
| Termination/exit | data export, deletion, lock-in |

## 2. Review points and common pitfalls

**Usage rights & limits**
- Commercial use on a free tier is often prohibited or conditional.
- Redistribution of API results to end users is sometimes limited.
- Automation/scraping is often explicitly prohibited even when technically trivial
  (relevant: Moodle/university systems, ticketing and shop systems).
- Rate limits: violation = contract breach + blocking risk; constrain locally with
  backoff/budgets.
- Caching/storing results is frequently prohibited (e.g. search APIs).

**Data use**
- “We use your data to improve our services” = possible training use; check and
  document the opt-out.
- Record provider retention (days/“as long as necessary”).
- Observe human-review clauses for free text/documents.

**Data protection terms**
- DPA present? If not evidenced: finding (Art. 28 DSGVO), do not simply assume.
- Subprocessor list and change mechanism (right to object).
- Third-country transfer: standard contractual clauses + Transfer Impact
  Assessment (TIA) evaluating the legal situation in the destination country;
  missing basis = High/Critical.
- Role clarity: is the provider a controller (own purposes) or a processor? This
  determines obligations and information needs.

**AI-specific**
- Are inputs used for training (default vs. opt-out)?
- Does reuse as one's own product constitute a “substantial modification” under
  the AI Act (new provider role, Art. 25)?
- Transparency: users must recognize AI involvement (Art. 50 AI Act, where
  applicable).
- Do not use trademarks/model names misleadingly (§§ 3, 5 UWG).

**Accessibility/consumer**
- Embedded widgets must not degrade WCAG 2.2 AA conformance.
- Consumer information (prices, term, termination) must be correct (§§ 312 ff.,
  327 ff. BGB, PAngV).

## 3. Assessment schema

For each integration, add one line to the Legal Risk Register:
`permissible` · `permissible with conditions (documented)` · `not permissible →
alternative` · `Unknown / Requires Legal Review`.
For “unclear”: state the concrete open question and which source will answer it
(ToS section, provider statement, legal review). Never claim “ToS permits this”
without a cited clause + date.

## 4. Preferred technical solutions in case of conflict

1. Local/offline alternative (local-first, self-hosting) — removes transfer and
   ToS risk.
2. Switch to a provider with a clear DPA/SCC and no training use.
3. Remove the feature rather than carry the risk (scope reduction).
4. Opt-in + data minimization + redaction when the benefit justifies the residual
   risk (document the decision, never silently).

## 5. Evidence

ToS/AUP excerpt with URL, section, retrieval date; DPA reference (or “not
evidenced”); subprocessor page; TIA note; code evidence for the sending location.
