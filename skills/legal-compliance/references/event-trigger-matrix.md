# Event trigger matrix — review depth by event

Version 1.0 · Summary of Policy § 6. Evaluate **before** acting.
No trigger ⇒ no review, documentation, or token use.

Depths: **L** light (rule, minutes) · **V** in-depth (affected dimension, playbook
section) · **F** full (complete audit + artifact update).

| Event | Depth | Dimension | Mandatory artifact update |
|---|---|---|---|
| Comment, formatting, test fix without logic change | L | — | — |
| Refactoring without data-flow/license change | L | — | — |
| New dependency | V | IP/license + supply chain (`osv-scanner`) | license inventory, NOTICE, SBOM |
| Major dependency upgrade | V | IP + security | SBOM |
| New external API / integration / SDK | V | contract + privacy | risk register, `PRIVACY.md` |
| New data fields / database schema | V | privacy | data inventory |
| New logs/telemetry/analytics | V | privacy + TDDDG § 25 | `PRIVACY.md`, TOM |
| New cookies / browser storage keys | V | privacy (TDDDG § 25) | `PRIVACY.md` |
| New assets (image/icon/font/model/fixture) | V | IP | asset provenance |
| Authentication/session/access-control change | V (at least L2 Council) | security + privacy | TOM, `SECURITY.md` |
| New AI feature / provider change | V (at least L2) | privacy (AI interfaces) + AI Act + contract | risk register, `PRIVACY.md` |
| Cloud/synchronization integration, cloud backup path | V | privacy + transfers | `PRIVACY.md`, TOM |
| Reverse-engineering task | V | IP + GeschGehG | risk register |
| New audience / market / jurisdiction | V–F | regulatory + consumer | `COMPLIANCE.md` |
| Name/branding change | V | trademarks | risk register |
| Public release / store submission | F | all | all |
| Repository visibility change (private→public) | F | all | all |
| Commercialization / pricing / contract | F | consumer + contract + regulatory | `COMPLIANCE.md` |
| Suspected data leakage or license/trademark violation | F | all | incident entry |
| New legal framework with an application date | L (register) / V (implementation) | regulatory | `COMPLIANCE.md` |

## Git coupling

- **Before commit:** L — only obvious violations (secrets, large assets, foreign
  license texts without NOTICE).
- **Before push (private):** L/V — update the register, no gate.
- **Before push (public) / release:** F with open Critical/High findings in
  licensing, privacy, or security → withhold push/release, continue locally, and
  document residual risk.
- **Before branch integration:** I — delta of findings since the branch point.
