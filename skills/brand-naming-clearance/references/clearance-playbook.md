# clearance playbook — der Trichter im Detail

### Stufe 1 — Kandidaten-Generierung

Strategie-Familien statt Zufallssilben (jede Kandidatin trägt `cat`, `strat`, `why`, `quality`):

- Klassische Wurzeln (lat./gr.: scire, noscere, memoria, ordo, pons, liber, …)
- Deutsche kohärente Compounds (Denk-, Merk-, Klar- …, Vorsicht vor Wörterbuch-Wörtern)
- Internationale Abstracta (7–9 Buchstaben, 3 Silben, weiche Endungen)
- Konzept-Metaphern (Garten, Archiv, Licht, Brücke, Karte)
- Legacy-Kandidaten (faire Neu-Bewertung mit Evidenz)

**Evidenzbasierte Lektion (2026-11-26, R-NAME-02):** kurze klassische Wörter (5–6 Buchstaben)
und reine Latinismen sind im Software-Feld nahezu vollständig besetzt; überleben meist nur
längere Wurzel-Blends („scivona-Muster“: Wurzel + unverwechselbare Endung) oder unberührte
Compounds. Wer nach Masseneliminierung neue Kandidaten generiert, sollte das Muster der
Überlebenden kopieren, nicht das der Gefallenen.

### Stufe 2 — Screening-Regeln (deterministisch, `screen.mjs`)

Hard-Discards: Non-ASCII, <4 Buchstaben, 4-Konsonanten-Run, Verbots-Substrings
(Fremdmarken), Negative-Substrings (DE/EN), verbotene Komposita (word+AI/GPT/Cloud/Hub/
Flow/Sync/Pro/Smart). Warnungen (kein Discard): Phonetik-Nähe zu bekannten Marken
(Kölner Phonetik + Jaro-Winkler ≥0.86), th/ph-Anfänge, j/y/v/w-Mischungen, 3-Vokal-Runs.

### Stufe 5 — Kollisions-Screening (Suchmaschinen wirksam einsetzen)

Pro Kandidatin mindestens: `"<name>" software OR app OR company OR trademark` und
`"<name>" trademark OR marke OR DPMA OR EUIPO`; bei Verdacht: OR-Kombinationen,
GitHub/npm/pypi separat, Firmenregister-Spiegel. **Kontrollexperiment:** bei
ungewöhnlich leeren Ergebnissen einen Nonsense-Kontrollnamen gegenprüfen (deckt
Client-Challenge-Seiten wie PyPI auf, die HTTP 200 + Challenge statt 404 liefern).

### Stufe 6 — Adversariale Nachbarschaft (der wichtigste Qualitätsschritt)

Variantenliste erzeugen (`variants.mjs`), dann die realistisch verwwechselbaren Fälle
explizit suchen: 1-Edit-Nachbarn, k/c-Schreibungen, stumme Konsonanten im EN, Autokorrektur-
Kandidaten („hört man X, schreibt man Y?“). Belegte Fälle aus R-NAME-02:
Noscova ↔ Noskova (Wimbledon, Autokorrektur), libessa ↔ Libresse (DE-Markenwerbung),
denkara ↔ Tenkara, gnosira ↔ Nosira. **Die Nachbarschaft ist nie leer — die Frage ist,
wer dort wohnt und in welcher Warenklasse.**

### Scoring & Gates

Gewichte: Recht 30 · Domain/Kosten 20 · Distinktivität 15 · Merkbarkeit 10 ·
Internationalität 10 · Erweiterung 5 · SEO 5 · Ökosystem 5. Gate-Werte:
PASS / FAIL / BLOCKED / NOT VERIFIED. **GATE RESEARCH_COMPLETENNESS bleibt NOT VERIFIED,
solange die interaktive Register-Kollaboration offen ist — ein Preliminary-Bericht
vergibt kein vollständiges Gate-Grün.** Ein gefallenes Gate kann durch Punkte nie
kompensiert werden.
