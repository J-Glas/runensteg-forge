// R-NAME-02 — Stage 1 candidate pool.
// Curated by strategy families (no random syllable concatenation).
// cat: FANCIFUL | ARBITRARY | SUGGESTIVE (trademark spectrum)
// quality: A = strong rationale/phonetics, B = solid, C = filler (only survives if domain-rich)
// note: known flags from prior knowledge (to be verified, not assumed).

export const CANDIDATES = [
  // === S1: Latin roots — knowledge/mind ===
  { name: "Sciva", cat: "FANCIFUL", strat: "lat-scire", why: "scire (to know) + -va: short coined word, knowledge root, 2 syllables", quality: "A" },
  { name: "Scivona", cat: "FANCIFUL", strat: "lat-scire", why: "scire + abundance suffix -ona: the full store of knowledge", quality: "B" },
  { name: "Nosco", cat: "ARBITRARY", strat: "lat-noscere", why: "Latin noscere = to get to know/recognize; real Latin verb, arbitrary for software", quality: "A" },
  { name: "Noscera", cat: "FANCIFUL", strat: "lat-noscere", why: "noscere derivation, sounds like a place of knowing", quality: "B" },
  { name: "Sapira", cat: "FANCIFUL", strat: "lat-sapere", why: "sapere (to know/taste, cf. SAPERE AUDE) + -ra", quality: "A" },
  { name: "Savio", cat: "FANCIFUL", strat: "lat-sapere", why: "close to sapere/savoir; wise, bright sound", quality: "B", note: "Savio is also a given name (Saint Dominic Savio)" },
  { name: "Sciens", cat: "ARBITRARY", strat: "lat-scire", why: "sciens = participle ‘knowing’; Latin independent word", quality: "B", note: "strong science association" },
  { name: "Sagio", cat: "FANCIFUL", strat: "lat-sagire", why: "sagire = perceive sharply (root of sagax); a fine instinct for relevance", quality: "A" },
  { name: "Cognovia", cat: "FANCIFUL", strat: "lat-cognoscere", why: "cognoscere stem: ‘get to know’, internationally pronounceable", quality: "C" },
  { name: "Cogneo", cat: "FANCIFUL", strat: "lat-cognoscere", why: "cognosco + -eo: knowing/wisdom in one word", quality: "B", note: "check cog machinery association" },
  { name: "Teneo", cat: "ARBITRARY", strat: "lat-tenere", why: "teneo = I hold/retain — you keep your knowledge (ownership)", quality: "A" },
  { name: "Reperio", cat: "ARBITRARY", strat: "lat-reperire", why: "reperio = I find/discover — a concise search promise", quality: "A" },
  { name: "Quaero", cat: "ARBITRARY", strat: "lat-quaerere", why: "quaero = I seek/ask (root of query/quest)", quality: "B" },
  { name: "Foveo", cat: "ARBITRARY", strat: "lat-fovere", why: "foveo = I nurture and care for — cultivate knowledge instead of managing it", quality: "B" },
  { name: "Maneo", cat: "ARBITRARY", strat: "lat-manere", why: "maneo = I remain — persistence, local-first", quality: "B" },
  { name: "Vigilo", cat: "ARBITRARY", strat: "lat-vigilare", why: "vigilo = I stay awake/alert — deadlines in view", quality: "B" },
  { name: "Custos", cat: "ARBITRARY", strat: "lat-custos", why: "custos = guardian — keeper of your knowledge and data", quality: "A" },
  { name: "Pando", cat: "ARBITRARY", strat: "lat-pandere", why: "pandere = spread/open — unfold knowledge", quality: "B", note: "Pando is widely used as a project name — check" },
  { name: "Tego", cat: "ARBITRARY", strat: "lat-tegere", why: "tego = I protect/cover — a privacy promise", quality: "B", note: "4 letters; length exception" },
  { name: "Apera", cat: "FANCIFUL", strat: "lat-aperire", why: "aperire (to open) + -a: opening up knowledge", quality: "C" },

  // === S2: Latin/Greek roots — order/clarity/place ===
  { name: "Ordo", cat: "ARBITRARY", strat: "lat-ordo", why: "ordo = order/row; classic, concise", quality: "B", note: "short; high conflict probability" },
  { name: "Ordia", cat: "FANCIFUL", strat: "lat-ordo", why: "ordo derivation, softer sound, immediately writable", quality: "B", note: "Wikimedia tool Ordia is known — check" },
  { name: "Ordna", cat: "SUGGESTIVE", strat: "sv-ordna", why: "Swedish ordna = put in order; Scandinavian clarity", quality: "A" },
  { name: "Sanera", cat: "SUGGESTIVE", strat: "lat-sanare", why: "sanieren/sanare = restore, put back in order", quality: "B", note: "check medical connotation" },
  { name: "Klaro", cat: "SUGGESTIVE", strat: "de-klar", why: "klar + -o: clarity as a product promise", quality: "A", note: "check phonetic proximity to Klarna" },
  { name: "Klaria", cat: "FANCIFUL", strat: "de-klar", why: "klar + -ia; more international than plain ‘klar’", quality: "B" },
  { name: "Klarium", cat: "FANCIFUL", strat: "de-klar", why: "clarity + -ium (place suffix): the place of clarity", quality: "B" },
  { name: "Klarwerk", cat: "SUGGESTIVE", strat: "de-komp", why: "klar + Werk: German craftsmanship for knowledge", quality: "B", note: "Denkwerk GmbH Berlin exists (agency) — check" },
  { name: "Lumara", cat: "FANCIFUL", strat: "lat-lumen", why: "lumen (light) + -ara: light over the store of knowledge", quality: "A" },
  { name: "Lumeno", cat: "FANCIFUL", strat: "lat-lumen", why: "lumen + -o: bright, short, friendly", quality: "B" },
  { name: "Klarova", cat: "FANCIFUL", strat: "de-klar", why: "klar + -ova; Slavic fullness, easy in DE/EN", quality: "C" },

  // === S3: Latin/Greek roots — memory/archive/chest ===
  { name: "Mnemora", cat: "FANCIFUL", strat: "gr-mneme", why: "Mneme (memory) + -ora: a place of memory", quality: "A", note: "check Mnemosyne SRS colony (adjacent class)" },
  { name: "Mnemova", cat: "FANCIFUL", strat: "gr-mneme", why: "Mneme + nova: new memory", quality: "C" },
  { name: "Memoro", cat: "FANCIFUL", strat: "lat-memoria", why: "memoria feel, Esperanto-like, international", quality: "C" },
  { name: "Armarium", cat: "ARBITRARY", strat: "lat-armarium", why: "armarium = medieval book cabinet! A deep cut for a private knowledge collection", quality: "A" },
  { name: "Scrinium", cat: "ARBITRARY", strat: "lat-scrinium", why: "scrinium = Roman scroll case/document box — the personal archive of antiquity", quality: "A" },
  { name: "Arcula", cat: "ARBITRARY", strat: "lat-arcula", why: "arcula = small box; your knowledge in its own box (local-first)", quality: "B" },
  { name: "Capsa", cat: "ARBITRARY", strat: "lat-capsa", why: "capsa = book box (root of capsule); archive metaphor", quality: "B" },
  { name: "Arkiva", cat: "SUGGESTIVE", strat: "lat-archivum", why: "archive + -a; obviousness with character", quality: "C", note: "descriptive tendency — survives only with a strong domain" },
  { name: "Arkivar", cat: "SUGGESTIVE", strat: "no-arkivar", why: "Scandinavian/German ‘archivist’: your personal archivist", quality: "B" },
  { name: "Notarium", cat: "FANCIFUL", strat: "lat-nota", why: "nota + -arium: the place of notes", quality: "B" },
  { name: "Pinakes", cat: "ARBITRARY", strat: "gr-pinakes", why: "Pinakes = the first library catalogue of the Library of Alexandria (Callimachus)", quality: "A", note: "scholarly Pinakes database (IRHT) is known — check" },
  { name: "Hortus", cat: "ARBITRARY", strat: "lat-hortus", why: "hortus = garden: knowledge-garden metaphor (plant, grow, harvest)", quality: "A" },
  { name: "Horta", cat: "ARBITRARY", strat: "pt-horta", why: "Portuguese horta = vegetable garden; short and warm", quality: "B" },
  { name: "Domum", cat: "ARBITRARY", strat: "lat-domum", why: "domum (homeward): bring it home — local-first", quality: "B" },
  { name: "Solum", cat: "ARBITRARY", strat: "lat-solum", why: "solum = soil/ground: the foundation beneath everything", quality: "B" },
  { name: "Adyton", cat: "ARBITRARY", strat: "gr-adyton", why: "adyton = inaccessible inner temple room — your private data space", quality: "B", note: "obscure but unique" },
  { name: "Naos", cat: "ARBITRARY", strat: "gr-naos", why: "naos = innermost temple room; 4 letters, length exception", quality: "C" },
  { name: "Megaron", cat: "ARBITRARY", strat: "gr-megaron", why: "megaron = great hall of Mycenaean palaces — your hall of knowledge", quality: "B" },

  // === S4: Greek concepts — intellect/virtue ===
  { name: "Noema", cat: "ARBITRARY", strat: "gr-noema", why: "noema = thought/what is thought (Husserl); short, philosophical, premium", quality: "A" },
  { name: "Noeto", cat: "FANCIFUL", strat: "gr-noetos", why: "noētos = comprehensible/thinkable; verbal feel", quality: "B" },
  { name: "Noeta", cat: "FANCIFUL", strat: "gr-noesis", why: "noesis/noeta: family of thinking", quality: "B" },
  { name: "Noetica", cat: "FANCIFUL", strat: "gr-noetike", why: "noētikē = study of thought", quality: "C" },
  { name: "Topos", cat: "ARBITRARY", strat: "gr-topos", why: "topos = place; rhetorical topos = place for thought — knowledge has places", quality: "A" },
  { name: "Ontos", cat: "ARBITRARY", strat: "gr-ontology", why: "ont- (being/knowing-being): ontology as a core PKM concept", quality: "B" },
  { name: "Holos", cat: "ARBITRARY", strat: "gr-holos", why: "holos = whole: the complete overview", quality: "B" },
  { name: "Kleio", cat: "ARBITRARY", strat: "gr-kleio", why: "Kleio = muse of history (‘the celebrator’)", quality: "B", note: "phonetically close to Clio (major legal SaaS) — check" },
  { name: "Eunomia", cat: "ARBITRARY", strat: "gr-eunomia", why: "Eunomia = goddess of good order — core of the product", quality: "B", note: "eu prefix positive; length 7 OK" },
  { name: "Arete", cat: "ARBITRARY", strat: "gr-arete", why: "aretē = excellence/virtue — development through knowledge", quality: "A", note: "check English pronunciation ambiguity" },
  { name: "Phronesis", cat: "ARBITRARY", strat: "gr-phronesis", why: "phronēsis = practical wisdom (3rd intellectual virtue)", quality: "C", note: "Phronesis philosophy journal exists since 1955 — check" },
  { name: "Glossa", cat: "ARBITRARY", strat: "gr-glossa", why: "glossa = tongue/gloss: marginal notes as the original form of commentary", quality: "B" },
  { name: "Scholia", cat: "ARBITRARY", strat: "gr-scholia", why: "scholia = ancient marginal notes on texts — annotations as a cultural original", quality: "A" },
  { name: "Lexara", cat: "FANCIFUL", strat: "gr-lexis", why: "lexis (word/text) + -ara", quality: "B" },
  { name: "Lexio", cat: "FANCIFUL", strat: "gr-lexis", why: "lexis + -io: texts, short and tech-friendly", quality: "B" },

  // === S5: Library/book traditions (deep cuts) ===
  { name: "Incipit", cat: "ARBITRARY", strat: "lat-incipit", why: "incipit = ‘here it begins’ (manuscript opening): the start of your knowledge", quality: "A" },
  { name: "Colophon", cat: "ARBITRARY", strat: "gr-colophon", why: "kolophōn = ancient publication mark; bookish, serious impression", quality: "B" },
  { name: "Portolan", cat: "ARBITRARY", strat: "portolan", why: "portolan = medieval nautical chart: navigation across your knowledge", quality: "A" },
  { name: "Karta", cat: "ARBITRARY", strat: "sv-karta", why: "karta = map (Swedish/Polish): the map of your knowledge", quality: "B" },
  { name: "Tela", cat: "ARBITRARY", strat: "lat-tela", why: "tela = web/net: the fabric of notes", quality: "B", note: "4 letters; collision risk" },
  { name: "Texo", cat: "ARBITRARY", strat: "lat-texere", why: "texo = I weave (root of text!): text as fabric", quality: "A", note: "4 letters; exception only if strong" },
  { name: "Weft", cat: "ARBITRARY", strat: "en-weft", why: "weft = weft thread in weaving; English, concise, no tech cliché", quality: "C", note: "English-only vocabulary" },
  { name: "Copia", cat: "ARBITRARY", strat: "lat-copia", why: "copia = store/abundance (copia rerum): your store of knowledge", quality: "B" },
  { name: "Quinta", cat: "ARBITRARY", strat: "lat-quintus", why: "quinta essentia = the fifth element, the purest extract", quality: "B", note: "check phonetic proximity to La Quinta (hotels)" },
  { name: "Tacit", cat: "ARBITRARY", strat: "en-tacit", why: "tacit knowledge = implicit knowledge: exactly the product domain", quality: "A" },
  { name: "Engram", cat: "SUGGESTIVE", strat: "neuro-engram", why: "engram = memory trace in the brain; cognitive solidity", quality: "B", note: "gaming term (Destiny items) — check" },
  { name: "Sova", cat: "ARBITRARY", strat: "cz-sova", why: "sova = owl (Czech/Croatian): owl as a wisdom symbol, short", quality: "B", note: "check English pronunciation of Slavic words" },
  { name: "Kenning", cat: "ARBITRARY", strat: "nordic-kenning", why: "kenning = Norse double metaphor for knowledge (figurative language)", quality: "B", note: "Norse family in the prior list" },
  { name: "Kenova", cat: "FANCIFUL", strat: "de-kennen", why: "kennen + nova: newly knowing/getting acquainted", quality: "C" },
  { name: "Pharos", cat: "ARBITRARY", strat: "gr-pharos", why: "Pharos = Lighthouse of Alexandria: orientation above the library", quality: "A", note: "Pharos software companies are known — check" },
  { name: "Delos", cat: "ARBITRARY", strat: "gr-delos", why: "Delos = birthplace of Apollo (god of arts/knowledge); arbitrary, classic", quality: "B" },
  { name: "Pythia", cat: "ARBITRARY", strat: "gr-pythia", why: "Pythia = Oracle of Delphi: answers from your own material (Ask feature)", quality: "B" },
  { name: "Kastalia", cat: "FANCIFUL", strat: "gr-kastalia", why: "Kastalia = spring of the Muses at Delphi + Hesse's Castalia knowledge order", quality: "B", note: "Castalia House (publisher) is phonetically identical — check" },
  { name: "Torana", cat: "ARBITRARY", strat: "ind-torana", why: "Torana = Indian ceremonial gateway: passage to knowledge", quality: "C" },

  // === S6: Germanic clarity compounds (DE-first) ===
  { name: "Lesart", cat: "ARBITRARY", strat: "de-lesart", why: "Lesart = one's own interpretation/version of a text; ownership of understanding", quality: "B", note: "check English pronunciation ‘less-art’" },
  { name: "Denkraum", cat: "SUGGESTIVE", strat: "de-denkraum", why: "Denkraum = reserved space for thinking (Braitenberg); core product promise", quality: "A" },
  { name: "Denkart", cat: "SUGGESTIVE", strat: "de-denkart", why: "Denkart = a way of thinking; personal methodology", quality: "C" },
  { name: "Lichtung", cat: "ARBITRARY", strat: "de-lichtung", why: "Lichtung = Heidegger's place where something becomes visible; poetic, German", quality: "C", note: "hard to pronounce in English — only strong in DE" },
  { name: "Kartei", cat: "ARBITRARY", strat: "de-kartei", why: "Kartei = classic card index (flashcards): the original German knowledge tool", quality: "B" },
  { name: "Tenke", cat: "ARBITRARY", strat: "no-tenke", why: "Norwegian tenke = to think; Nordic restraint", quality: "C" },

  // === S7: Study/tradition Latin ===
  { name: "Studeo", cat: "ARBITRARY", strat: "lat-studeo", why: "studeo = I apply myself to something/study; real verb without ‘school’ stigma", quality: "A" },
  { name: "Studea", cat: "FANCIFUL", strat: "lat-studeo", why: "studeo + -a: feminine place of study", quality: "B" },
  { name: "Studiolo", cat: "ARBITRARY", strat: "it-studiolo", why: "studiolo = Renaissance study (Federico da Montefeltro); private study", quality: "A", note: "8 letters, exception for strength" },
  { name: "Atelio", cat: "FANCIFUL", strat: "fr-atelier", why: "atelier + -io: the workshop of your thinking", quality: "C" },
  { name: "Opifex", cat: "ARBITRARY", strat: "lat-opifex", why: "opifex = craftsman/creator: workshop impression", quality: "C", note: "adjacent to Artifex (Ghostscript company) — check" },
  { name: "Skriba", cat: "FANCIFUL", strat: "lat-scriba", why: "scriba (scribe) in German spelling: your own scribe", quality: "B" },
  { name: "Skribo", cat: "FANCIFUL", strat: "eo-skribo", why: "Esperanto skribo = writing; internationally neutral", quality: "C" },
  { name: "Notera", cat: "ARBITRARY", strat: "sv-notera", why: "Swedish notera = to note; plain, tactile word", quality: "C" },
  { name: "Semio", cat: "FANCIFUL", strat: "gr-semeion", why: "semeion = sign: proximity to semiotics (signs and meaning)", quality: "C" },

  // === S8: Trust/reliability Latin ===
  { name: "Veriso", cat: "FANCIFUL", strat: "lat-verus", why: "verus (true) + -iso: truthfulness", quality: "B" },
  { name: "Verus", cat: "ARBITRARY", strat: "lat-verus", why: "verus = true; classic, 5 letters", quality: "B" },
  { name: "Verita", cat: "FANCIFUL", strat: "lat-veritas", why: "veritas derivation without religious Harvard overtones", quality: "C" },
  { name: "Certus", cat: "ARBITRARY", strat: "lat-certus", why: "certus = sure/firm: reliability", quality: "B" },
  { name: "Curava", cat: "FANCIFUL", strat: "lat-cura", why: "cura (care) + -ava: care for your knowledge objects", quality: "B" },
  { name: "Pontea", cat: "FANCIFUL", strat: "lat-pons", why: "pons (bridge) + -ea: the Moodle→local→AI bridge, generic enough", quality: "A" },
  { name: "Sagena", cat: "ARBITRARY", strat: "lat-sagena", why: "sagena = trawl net: gather instead of hunt", quality: "C" },
  { name: "Sagita", cat: "FANCIFUL", strat: "lat-sagitta", why: "sagitta = arrow: focus/deadline finding", quality: "C" },

  // === S9: International coined (premium phonetics) ===
  { name: "Navira", cat: "FANCIFUL", strat: "coined-nav", why: "nav- (navigation/new) + -ira: paths through knowledge", quality: "B" },
  { name: "Novira", cat: "FANCIFUL", strat: "coined-nov", why: "nova + -ira: fresh sound, no forced meaning", quality: "B" },
  { name: "Orvia", cat: "FANCIFUL", strat: "coined-ord", why: "ord sound + -via (way): order as a path", quality: "B" },
  { name: "Eluna", cat: "FANCIFUL", strat: "coined-luna", why: "luna softness with its own vowel; night-study impression", quality: "C", note: "WoW addon Eluna is known — check" },
  { name: "Avina", cat: "FANCIFUL", strat: "coined", why: "soft vowel transition, no pressure of meaning", quality: "C" },
  { name: "Omira", cat: "FANCIFUL", strat: "coined", why: "omo (roundness) + -ira; calm sound", quality: "C" },
  { name: "Tanova", cat: "FANCIFUL", strat: "coined", why: "ta + nova: dynamic-neutral", quality: "C" },
  { name: "Veruna", cat: "FANCIFUL", strat: "coined-ver", why: "ver- (echo of truth/trust) + -una", quality: "C" },
  { name: "Virela", cat: "FANCIFUL", strat: "coined", why: "bright, 3 syllables, no burdened proximity", quality: "C" },
  { name: "Ovelia", cat: "FANCIFUL", strat: "coined", why: "ov softness; memorable", quality: "C" },
  { name: "Tavira", cat: "FANCIFUL", strat: "coined", why: "southern-bright; Portuguese city name exists (arbitrary coinage)", quality: "C" },
  { name: "Ondara", cat: "FANCIFUL", strat: "coined", why: "wave-like impression; neutral", quality: "C" },
  { name: "Candora", cat: "FANCIFUL", strat: "lat-candor", why: "candor = radiance/openness: clarity of expression", quality: "B" },
  { name: "Serica", cat: "ARBITRARY", strat: "lat-serica", why: "serica = silk: smooth, flowing workflow", quality: "C" },
  { name: "Rivelo", cat: "FANCIFUL", strat: "it-rivelare", why: "rivelare = reveal: knowledge becomes visible", quality: "B" },
  { name: "Capira", cat: "FANCIFUL", strat: "lat-capere", why: "capere (grasp/capture) + -ira: capture knowledge", quality: "B" },

  // === S10: Code-alphabet metaphors ===
  { name: "Codessa", cat: "FANCIFUL", strat: "lat-codex", why: "codex + -essa: book tradition with a feminine ending", quality: "B" },
  { name: "Arcova", cat: "FANCIFUL", strat: "lat-arca", why: "arca (box) + -ova: your own box", quality: "B" },
  { name: "Pith", cat: "ARBITRARY", strat: "en-pith", why: "pith = the marrow/the essential (‘the pith of the matter’)", quality: "B", note: "3–4 letters, exception only with a strong domain" },
  { name: "Vela", cat: "ARBITRARY", strat: "la-vela", why: "vela = sail (constellation Vela): voyage/wind impression", quality: "C" },
  { name: "Pyxis", cat: "ARBITRARY", strat: "la-pyxis", why: "pyxis = compass constellation + box: navigation + container in one", quality: "C" },

  // === S11: Legacy (R-NAME-01, undecided) — fair reassessment ===
  { name: "Runensteg", cat: "SUGGESTIVE", strat: "legacy-rname01", why: "prior-list candidate: runes + bridge; readable in DE/EN, but length 10", quality: "C", note: "Legacy: survives only with strong evidence" },
  { name: "Foliofjord", cat: "SUGGESTIVE", strat: "legacy-rname01", why: "prior-list candidate: leaf/sheet + fjord; length 10, ‘folio’ space taken", quality: "C", note: "Legacy" },
  { name: "BifrostLeaf", cat: "SUGGESTIVE", strat: "legacy-rname01", why: "prior-list candidate: Bifröst design family; CamelCase, length 10", quality: "C", note: "Legacy" },
];

// Immediate exclusions (Stage 2): known marks/products from prior knowledge — documented
// so the exclusion is reproducible. This list is a screening tool, not a register.
export const KNOWN_TAKEN = [
  "scireum", "lumio", "manus", "memora", "cognita", "cognite", "tenova", "temenos", "capio",
  "ordina", "vigeo", "floreo", "sileo", "stilo", "lumea", "arqiva", "aurelia", "aperio",
  "colligo", "perlego", "invenio", "coda", "quill", "scrivener", "zettlr", "logseq", "tana",
  "bear", "ulysses", "obsidian", "notion", "mnemosyne", "anki", "quizlet", "brainscape",
  "linear", "amie", "cron", "raycast", "arc", "opera", "tenor", "tempo", "saga", "argos",
  "orion", "lyra", "helios", "eos", "iris", "selene", "delphi", "atlas", "nexus", "vault",
  "keeper", "sage", "oracle", "kanban", "muse", "lark", "finch", "wren", "stoa", "metis",
  "kairos", "aion", "draco", "aquila", "corvus", "signum", "signa", "klarna", "intuit",
  "intuo", "moneta", "lumene", "vitaler", "pegasus", "codex", "tome", "topia", "fabrica",
];
