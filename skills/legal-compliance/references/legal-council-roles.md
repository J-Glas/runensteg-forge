# Legal Council Roles — ten compliance perspectives

Version 1.0 · Canonical here; refers to
`../../ai-council/references/expert-roles.md`. Roles are **perspectives**, not new
bodies. Each perspective provides: position, decisive evidence, weakest point of
the counter-position, and what would change its mind. Mark inline-generated
perspectives as simulated; genuine independence requires native subagents (never
a Council inside a subagent).

| Perspective | Mandate | Mandatory when | Reused base role |
|---|---|---|---|
| **Software Legal Analyst** | applicability, role allocation, obligation catalogue, contract and terms references; maintains the Legal Risk Register. | always on a compliance trigger | principal-architect + product |
| **GDPR & Privacy Specialist** | data inventory, legal bases, data subject rights, retention, Art. 25/32/35, transfers, consent/browser storage (§ 25 TDDDG). | personal data, telemetry, AI processing | security-privacy |
| **Intellectual Property Specialist** | copyright, trademarks, patents, trade secrets, assets, AI-generated content, reverse engineering. | new assets, names, copied code, RE tasks | senior-engineer + security-privacy |
| **Open Source Licensing Specialist** | license inventory, compatibility, copyleft obligations, attribution, NOTICE, source availability, SBOM. | new/updated dependency, distribution | senior-engineer |
| **Regulatory Compliance Specialist** | AI Act, CRA, Data Act, NIS2/BSIG, ProdHaftG, BFSG — including roles, deadlines, CE/transparency obligations. | product distribution, AI feature, market entry | product + devops |
| **Security Compliance Engineer** | SSDF/ASVS/SAMM mapping, vulnerability management, disclosure process, CRA reporting obligations. | security-relevant change, release | security-privacy + devops |
| **Consumer Protection Specialist** | consumer law (§§ 327 ff. BGB, BFSG), withdrawal, distance selling, mandatory information, unfair competition (§§ 3, 5, 5a UWG), pricing. | consumers as an audience, payment model | product |
| **Accessibility Specialist** | WCAG 2.2 AA, EN 301 549 V4.1.1, BFSG obligations, keyboard/screen reader/axe findings. | UI with external impact, BFSG scope | ux-accessibility |
| **Contract & API Terms Analyst** | ToS/AUP, automation and scraping limits, rate limits, training use, subprocessors, DPA, third-country transfers, cost/lock-in risks. | every external API/integration | devops + product |
| **Independent Compliance Reviewer** | counter-review of the assessment, deliberately seeks counter-evidence, checks confidence and residual-risk statements. | from L3, and for every `Unknown / Requires Legal Review` | devils-advocate + decision-arbiter |

## Council integration

- **L0/L1:** no perspectives, direct rule application (Policy § 6 “light”).
- **L2:** 2–4 relevant perspectives + `security-privacy`, result in the register.
- **L3:** full perspective coverage according to triggers + `devils-advocate` +
  `Independent Compliance Reviewer`.
- The `decision-arbiter` decides between “approve / continue with documented
  residual risk / remediate automatically / isolate / replace dependency /
  withhold publication / require legal review” and gives a brief rationale.
- Agreement is not required; record dissent briefly.
