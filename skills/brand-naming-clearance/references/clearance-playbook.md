# Clearance playbook — the funnel in detail

### Stage 1 — Candidate generation

Strategy families instead of random syllables (each candidate has `cat`, `strat`,
`why`, `quality`):

- Classical roots (Lat./Gk.: scire, noscere, memoria, ordo, pons, liber, …)
- Coherent German compounds (Denk-, Merk-, Klar- …, beware of dictionary words)
- International abstract forms (7–9 letters, 3 syllables, soft endings)
- Concept metaphors (garden, archive, light, bridge, map)
- Legacy candidates (fair reassessment with evidence)

**Evidence-based lesson (2026-11-26, R-NAME-02):** short classical words (5–6
letters) and pure Latinisms are almost entirely taken in software; usually only
longer root blends (“scivona pattern”: root + distinctive ending) or untouched
compounds survive. When generating new candidates after mass elimination, copy the
pattern of the survivors, not the fallen.

### Stage 2 — Screening rules (deterministic, `screen.mjs`)

Hard discards: non-ASCII, <4 letters, 4-consonant run, forbidden substrings
(third-party marks), negative substrings (DE/EN), forbidden compounds
(word+AI/GPT/Cloud/Hub/Flow/Sync/Pro/Smart). Warnings (not discards): phonetic
proximity to known marks (Cologne phonetics + Jaro-Winkler ≥0.86), th/ph initials,
j/y/v/w mixes, 3-vowel runs.

### Stage 5 — Collision screening (using search engines effectively)

Per candidate, at least: `"<name>" software OR app OR company OR trademark` and
`"<name>" trademark OR marke OR DPMA OR EUIPO`; on suspicion: OR combinations,
GitHub/npm/pypi separately, company-register mirrors. **Control experiment:** for
unusually empty results, check a nonsense control name (catches client-challenge
pages such as PyPI returning HTTP 200 + challenge instead of 404).

### Stage 6 — Adversarial neighborhood (the most important quality step)

Generate a variant list (`variants.mjs`), then explicitly search realistic
confusion cases: 1-edit neighbors, k/c spellings, silent consonants in English,
autocorrect candidates (“does X sound right but get written Y?”). Documented cases
from R-NAME-02: Noscova ↔ Noskova (Wimbledon, autocorrect), libessa ↔ Libresse
(German trademark advertising), denkara ↔ Tenkara, gnosira ↔ Nosira. **The
neighborhood is never empty — the question is who lives there and in which class
of goods.**

### Scoring & gates

Weights: law 30 · domain/cost 20 · distinctiveness 15 · memorability 10 ·
internationality 10 · extension 5 · SEO 5 · ecosystem 5. Gate values: PASS / FAIL /
BLOCKED / NOT VERIFIED. **RESEARCH_COMPLETENESS remains NOT VERIFIED while
interactive registry collaboration is open — a preliminary report does not earn a
full green gate.** A failed gate can never be compensated by points.
