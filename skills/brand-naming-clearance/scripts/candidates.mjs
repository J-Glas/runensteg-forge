// R-NAME-02 — Stage 1 candidate pool.
// Curated by strategy families (no random syllable concatenation).
// cat: FANCIFUL | ARBITRARY | SUGGESTIVE (trademark spectrum)
// quality: A = strong rationale/phonetics, B = solid, C = filler (only survives if domain-rich)
// note: known flags from prior knowledge (to be verified, not assumed).

export const CANDIDATES = [
  // === S1: Latin roots — knowledge/mind ===
  { name: "Sciva", cat: "FANCIFUL", strat: "lat-scire", why: "scire (wissen) + -va: kurzes Kunstwort, Wissens-Wurzel, 2 Silben", quality: "A" },
  { name: "Scivona", cat: "FANCIFUL", strat: "lat-scire", why: "scire + Fülle-Endung -ona: der ganze Vorrat an Wissen", quality: "B" },
  { name: "Nosco", cat: "ARBITRARY", strat: "lat-noscere", why: "lat. noscere = kennenlernen/erkennen; echtes lateinisches Verb, für Software willkürlich", quality: "A" },
  { name: "Noscera", cat: "FANCIFUL", strat: "lat-noscere", why: "noscere-Ableitung, klingt wie eine Ortschaft des Erkennens", quality: "B" },
  { name: "Sapira", cat: "FANCIFUL", strat: "lat-sapere", why: "sapere (wissen/schmecken, vgl. SAPERE AUDE) + -ra", quality: "A" },
  { name: "Savio", cat: "FANCIFUL", strat: "lat-sapere", why: "sapere/savoir-Nähe; kluger, heller Klang", quality: "B", note: "Savio ist auch ein Vorname (hl. Dominikus Savio)" },
  { name: "Sciens", cat: "ARBITRARY", strat: "lat-scire", why: "sciens = Partizip ‚wissend‘; lateinisches Eigenwort", quality: "B", note: "Assoziation science stark" },
  { name: "Sagio", cat: "FANCIFUL", strat: "lat-sagire", why: "sagire = scharf wahrnehmen (Wurzel von sagax); der feine Spürsinn fürs Relevante", quality: "A" },
  { name: "Cognovia", cat: "FANCIFUL", strat: "lat-cognoscere", why: "cognoscere-Stamm: ‚kennen lernen‘, international aussprechbar", quality: "C" },
  { name: "Cogneo", cat: "FANCIFUL", strat: "lat-cognoscere", why: "cognosco + -eo: kennen/wissen in einem Wort", quality: "B", note: "cog-Maschinen-Assoziation prüfen" },
  { name: "Teneo", cat: "ARBITRARY", strat: "lat-tenere", why: "teneo = ich halte/festhalten — du behältst dein Wissen (ownership)", quality: "A" },
  { name: "Reperio", cat: "ARBITRARY", strat: "lat-reperire", why: "reperio = ich finde/auffinden — kernige Such-Versprechen", quality: "A" },
  { name: "Quaero", cat: "ARBITRARY", strat: "lat-quaerere", why: "quaero = ich suche/frage (Wurzel von query/quest)", quality: "B" },
  { name: "Foveo", cat: "ARBITRARY", strat: "lat-fovere", why: "foveo = ich hege und pflege — Wissen pflegen statt verwalten", quality: "B" },
  { name: "Maneo", cat: "ARBITRARY", strat: "lat-manere", why: "maneo = ich bleibe — Persistenz, Local-first", quality: "B" },
  { name: "Vigilo", cat: "ARBITRARY", strat: "lat-vigilare", why: "vigilo = ich wache/aufmerksam sein — Fristen im Blick", quality: "B" },
  { name: "Custos", cat: "ARBITRARY", strat: "lat-custos", why: "custos = der Hüter — Hüter deines Wissens und deiner Daten", quality: "A" },
  { name: "Pando", cat: "ARBITRARY", strat: "lat-pandere", why: "pandere = ausbreiten/eröffnen — Wissen entfalten", quality: "B", note: "Pando als Projektname verbreitet — prüfen" },
  { name: "Tego", cat: "ARBITRARY", strat: "lat-tegere", why: "tego = ich schütze/bedecke — Datenschutz-Versprechen", quality: "B", note: "4 Buchstaben; Ausnahme-Länge" },
  { name: "Apera", cat: "FANCIFUL", strat: "lat-aperire", why: "aperire (öffnen) + -a: Öffnung des Wissens", quality: "C" },

  // === S2: Latin/Greek roots — order/clarity/place ===
  { name: "Ordo", cat: "ARBITRARY", strat: "lat-ordo", why: "ordo = Ordnung/Reihe; klassisch, knapp", quality: "B", note: "kurz; Konfliktwahrscheinlichkeit hoch" },
  { name: "Ordia", cat: "FANCIFUL", strat: "lat-ordo", why: "ordo-Ableitung, weicher Klang, sofort schreibbar", quality: "B", note: "Wikimedia-Tool Ordia bekannt — prüfen" },
  { name: "Ordna", cat: "SUGGESTIVE", strat: "sv-ordna", why: "schwedisch ordna = in Ordnung bringen; skandinavische Klarheit", quality: "A" },
  { name: "Sanera", cat: "SUGGESTIVE", strat: "lat-sanare", why: "sanieren/sanare = herrichten, wieder ordnen", quality: "B", note: "medizinische Konnotation prüfen" },
  { name: "Klaro", cat: "SUGGESTIVE", strat: "de-klar", why: "klar + -o: Klarheit als Produktversprechen", quality: "A", note: "phonetische Nähe zu Klarna prüfen" },
  { name: "Klaria", cat: "FANCIFUL", strat: "de-klar", why: "klar + -ia; internationaler als reines ‚klar‘", quality: "B" },
  { name: "Klarium", cat: "FANCIFUL", strat: "de-klar", why: "Klarheit + -ium (Ortssuffix): der Ort der Klarheit", quality: "B" },
  { name: "Klarwerk", cat: "SUGGESTIVE", strat: "de-komp", why: "klar + Werk: deutsche Wertarbeit fürs Wissen", quality: "B", note: "Denkwerk GmbH Berlin existiert (agentur) — prüfen" },
  { name: "Lumara", cat: "FANCIFUL", strat: "lat-lumen", why: "lumen (Licht) + -ara: Licht über dem Wissensvorrat", quality: "A" },
  { name: "Lumeno", cat: "FANCIFUL", strat: "lat-lumen", why: "lumen + -o: hell, kurz, freundlich", quality: "B" },
  { name: "Klarova", cat: "FANCIFUL", strat: "de-klar", why: "klar + -ova; slawische Fülle, für DE/EN leicht", quality: "C" },

  // === S3: Latin/Greek roots — memory/archive/chest ===
  { name: "Mnemora", cat: "FANCIFUL", strat: "gr-mneme", why: "Mneme (Erinnerung) + -ora: Gedächtnis-Ort", quality: "A", note: "Mnemosyne-SRS-Kolonie prüfen (Klasse benachbart)" },
  { name: "Mnemova", cat: "FANCIFUL", strat: "gr-mneme", why: "Mneme + nova: neues Gedächtnis", quality: "C" },
  { name: "Memoro", cat: "FANCIFUL", strat: "lat-memoria", why: "memoria-Feel, Esperanto-artig, international", quality: "C" },
  { name: "Armarium", cat: "ARBITRARY", strat: "lat-armarium", why: "armarium = mittelalterlicher Bücherschrank! Deep cut für private Wissenssammlung", quality: "A" },
  { name: "Scrinium", cat: "ARBITRARY", strat: "lat-scrinium", why: "scrinium = römische Rollenkapsel/Dokumentenbox — das persönliche Archiv der Antike", quality: "A" },
  { name: "Arcula", cat: "ARBITRARY", strat: "lat-arcula", why: "arcula = Kästchen; dein Wissen im eigenen Kästchen (local-first)", quality: "B" },
  { name: "Capsa", cat: "ARBITRARY", strat: "lat-capsa", why: "capsa = Buchkasten (Wurzel von Kapsel); Archiv-Metapher", quality: "B" },
  { name: "Arkiva", cat: "SUGGESTIVE", strat: "lat-archivum", why: "Archiv + -a; Offensichtlichkeit mit Eigenheit", quality: "C", note: "deskriptive Tendenz — nur mit starker Domain überleben" },
  { name: "Arkivar", cat: "SUGGESTIVE", strat: "no-arkivar", why: "skandinavisch/deutsch ‚Archivar‘: der persönliche Archivar", quality: "B" },
  { name: "Notarium", cat: "FANCIFUL", strat: "lat-nota", why: "nota + -arium: der Ort der Notizen", quality: "B" },
  { name: "Pinakes", cat: "ARBITRARY", strat: "gr-pinakes", why: "Pinakes = der erste Bibliothekskatalog der Bibliothek von Alexandria (Kallimachos)", quality: "A", note: "wissenschaftliche Pinakes-Datenbank (IRHT) bekannt — prüfen" },
  { name: "Hortus", cat: "ARBITRARY", strat: "lat-hortus", why: "hortus = Garten: Knowledge-Garden-Metapher (pflanzen, wachsen, ernten)", quality: "A" },
  { name: "Horta", cat: "ARBITRARY", strat: "pt-horta", why: "portugiesisch horta = Nutzgarten; kurz und warm", quality: "B" },
  { name: "Domum", cat: "ARBITRARY", strat: "lat-domum", why: "domum (Heim-Richtung): bring es nach Hause — Local-first", quality: "B" },
  { name: "Solum", cat: "ARBITRARY", strat: "lat-solum", why: "solum = Boden/Grund: das Fundament unter allem", quality: "B" },
  { name: "Adyton", cat: "ARBITRARY", strat: "gr-adyton", why: "adyton = unbetretbarer Innenraum des Tempels — dein privater Datenraum", quality: "B", note: "obskur, aber einzigartig" },
  { name: "Naos", cat: "ARBITRARY", strat: "gr-naos", why: "naos = innerster Tempelraum; 4 Buchstaben, Ausnahme-Länge", quality: "C" },
  { name: "Megaron", cat: "ARBITRARY", strat: "gr-megaron", why: "megaron = großer Saal der mykenischen Paläste — deine Halle des Wissens", quality: "B" },

  // === S4: Greek concepts — intellect/virtue ===
  { name: "Noema", cat: "ARBITRARY", strat: "gr-noema", why: "noema = der Gedanke/das Gedachte (Husserl); kurz, philosophisch, premium", quality: "A" },
  { name: "Noeto", cat: "FANCIFUL", strat: "gr-noetos", why: "noētos = begreiflich/denkbar; Verb-Feel", quality: "B" },
  { name: "Noeta", cat: "FANCIFUL", strat: "gr-noesis", why: "noesis/noeta: Familie des Denkens", quality: "B" },
  { name: "Noetica", cat: "FANCIFUL", strat: "gr-noetike", why: "noētikē = Lehre vom Denken", quality: "C" },
  { name: "Topos", cat: "ARBITRARY", strat: "gr-topos", why: "topos = Ort; rhetorischer topos = Denkplatz — Wissen hat Orte", quality: "A" },
  { name: "Ontos", cat: "ARBITRARY", strat: "gr-ontology", why: "ont- (Sein/Wissen-Sein): Ontologie als PKM-Kernkonzept", quality: "B" },
  { name: "Holos", cat: "ARBITRARY", strat: "gr-holos", why: "holos = ganz: der ganze Überblick", quality: "B" },
  { name: "Kleio", cat: "ARBITRARY", strat: "gr-kleio", why: "Kleio = Muse der Geschichtsschreibung (‚die Rühmende‘)", quality: "B", note: "Clio (Legal-SaaS-Riese) phonetisch benachbart — prüfen" },
  { name: "Eunomia", cat: "ARBITRARY", strat: "gr-eunomia", why: "Eunomia = Göttin der guten Ordnung — Kern des Produkts", quality: "B", note: "eu-Präfix positiv; Länge 7 ok" },
  { name: "Arete", cat: "ARBITRARY", strat: "gr-arete", why: "aretē = Exzellenz/Tugend — Entfaltung durch Wissen", quality: "A", note: "EN-Aussprache-Mehrdeutigkeit prüfen" },
  { name: "Phronesis", cat: "ARBITRARY", strat: "gr-phronesis", why: "phronēsis = praktische Klugheit (3. intellektuelle Tugend)", quality: "C", note: "Philosophie-Fachzeitschrift Phronesis seit 1955 — prüfen" },
  { name: "Glossa", cat: "ARBITRARY", strat: "gr-glossa", why: "glossa = Zunge/Glosse: Randglossen als Ur-Kommentarform", quality: "B" },
  { name: "Scholia", cat: "ARBITRARY", strat: "gr-scholia", why: "scholia = antike Randkommentare zu Texten — Annotationen als kulturelle Urform", quality: "A" },
  { name: "Lexara", cat: "FANCIFUL", strat: "gr-lexis", why: "lexis (Wort/Text) + -ara", quality: "B" },
  { name: "Lexio", cat: "FANCIFUL", strat: "gr-lexis", why: "lexis + -io: Texte, kurz und tech-freundlich", quality: "B" },

  // === S5: Library/book traditions (deep cuts) ===
  { name: "Incipit", cat: "ARBITRARY", strat: "lat-incipit", why: "incipit = ‚hier beginnt es‘ (Handschriften-Eröffnung): Anfang deines Wissens", quality: "A" },
  { name: "Colophon", cat: "ARBITRARY", strat: "gr-colophon", why: "kolophōn = Verlagsschluss-Marke der Antike; büchernde, seriöse Anmutung", quality: "B" },
  { name: "Portolan", cat: "ARBITRARY", strat: "portolan", why: "Portolan = mittelalterliche Seekarte: Navigation über dein Wissen", quality: "A" },
  { name: "Karta", cat: "ARBITRARY", strat: "sv-karta", why: "karta = Karte (schwed./poln.): die Karte deines Wissens", quality: "B" },
  { name: "Tela", cat: "ARBITRARY", strat: "lat-tela", why: "tela = Gewebe/Netz: das Gewebe aus Notizen", quality: "B", note: "4 Buchstaben; Kollisionsrisiko" },
  { name: "Texo", cat: "ARBITRARY", strat: "lat-texere", why: "texo = ich webe (Wurzel von Text!): Text als Gewebe", quality: "A", note: "4 Buchstaben; Ausnahme nur wenn stark" },
  { name: "Weft", cat: "ARBITRARY", strat: "en-weft", why: "weft = Schussfaden beim Weben; engl., knapp, ohne Tech-Klischee", quality: "C", note: "EN-only-Vokabular" },
  { name: "Copia", cat: "ARBITRARY", strat: "lat-copia", why: "copia = Vorrat/Fülle (copia rerum): dein Vorrat an Wissen", quality: "B" },
  { name: "Quinta", cat: "ARBITRARY", strat: "lat-quintus", why: "quinta essentia = der fünfte Stoff, der reinste Extrakt", quality: "B", note: "La Quinta (Hotels) phonetisch prüfen" },
  { name: "Tacit", cat: "ARBITRARY", strat: "en-tacit", why: "tacit knowledge = implizites Wissen: exakt die Produkt-Domäne", quality: "A" },
  { name: "Engram", cat: "SUGGESTIVE", strat: "neuro-engram", why: "Engramm = Gedächtnisspur im Gehirn; kognitive Solidität", quality: "B", note: "Gaming-Term (Destiny-Items) — prüfen" },
  { name: "Sova", cat: "ARBITRARY", strat: "cz-sova", why: "sova = Eule (tschech./kroat.): Eule als Weisheitssymbol, kurz", quality: "B", note: "slawische Vokabeln EN-Aussprache prüfen" },
  { name: "Kenning", cat: "ARBITRARY", strat: "nordic-kenning", why: "Kenning = nordische Wissens-Doppelmetapher (Bild-Sprache für Wissen)", quality: "B", note: "Norse-Familie der Vorliste" },
  { name: "Kenova", cat: "FANCIFUL", strat: "de-kennen", why: "kennen + nova: neu kennen(lernen)", quality: "C" },
  { name: "Pharos", cat: "ARBITRARY", strat: "gr-pharos", why: "Pharos = Leuchtturm von Alexandria: Orientierung über der Bibliothek", quality: "A", note: "Pharos-Softwarefirmen bekannt — prüfen" },
  { name: "Delos", cat: "ARBITRARY", strat: "gr-delos", why: "Delos = Geburtsinsel Apollons (Gott der Künste/Wissens); willkürlich, klassisch", quality: "B" },
  { name: "Pythia", cat: "ARBITRARY", strat: "gr-pythia", why: "Pythia = Orakel von Delphi: Antworten aus deinem eigenen Material (Ask-Feature)", quality: "B" },
  { name: "Kastalia", cat: "FANCIFUL", strat: "gr-kastalia", why: "Kastalia = Quell der Musen bei Delphi + Hesses Wissens-Orden Castalia", quality: "B", note: "Castalia House (Verlag) phonetisch identisch — prüfen" },
  { name: "Torana", cat: "ARBITRARY", strat: "ind-torana", why: "Torana = indisches Ehrentor: Durchgang zu Wissen", quality: "C" },

  // === S6: Germanic clarity compounds (DE-first) ===
  { name: "Lesart", cat: "ARBITRARY", strat: "de-lesart", why: "Lesart = die eigene Deutung/Fassung eines Textes; ownership des Verständnisses", quality: "B", note: "EN-Aussprache ‚less-art‘ — prüfen" },
  { name: "Denkraum", cat: "SUGGESTIVE", strat: "de-denkraum", why: "Denkraum = reservierter Raum zum Nachdenken (Braitenberg); Kernproduktversprechen", quality: "A" },
  { name: "Denkart", cat: "SUGGESTIVE", strat: "de-denkart", why: "Denkart = Art zu denken; persönliche Methodik", quality: "C" },
  { name: "Lichtung", cat: "ARBITRARY", strat: "de-lichtung", why: "Lichtung = Heideggers Ort, wo etwas sichtbar wird; poetisch, deutsch", quality: "C", note: "EN schwer aussprechbar — nur DE-Starke" },
  { name: "Kartei", cat: "ARBITRARY", strat: "de-kartei", why: "Kartei = klassischer Karteikasten (Lernkartei): deutsches Ur-Knowledge-Tool", quality: "B" },
  { name: "Tenke", cat: "ARBITRARY", strat: "no-tenke", why: "norwegisch tenke = denken; nordische Reduziertheit", quality: "C" },

  // === S7: Study/tradition Latin ===
  { name: "Studeo", cat: "ARBITRARY", strat: "lat-studeo", why: "studeo = ich wende mich einer Sache zu/studiere; echtes Verb ohne ‚school‘-Stigma", quality: "A" },
  { name: "Studea", cat: "FANCIFUL", strat: "lat-studeo", why: "studeo + -a: femininer Studien-Ort", quality: "B" },
  { name: "Studiolo", cat: "ARBITRARY", strat: "it-studiolo", why: "studiolo = Renaissance-Arbeitszimmer (Federico da Montefeltro); privates Studierzimmer", quality: "A", note: "8 Buchstaben, Ausnahme wegen Stärke" },
  { name: "Atelio", cat: "FANCIFUL", strat: "fr-atelier", why: "atelier + -io: die Werkstatt deines Denkens", quality: "C" },
  { name: "Opifex", cat: "ARBITRARY", strat: "lat-opifex", why: "opifex = Handwerker/Schöpfer: Werkstatt-Anmutung", quality: "C", note: "Artifex (Ghostscript-Firma) benachbart — prüfen" },
  { name: "Skriba", cat: "FANCIFUL", strat: "lat-scriba", why: "scriba (Schreiber) in deutscher Schreibung: der eigene Schreiber", quality: "B" },
  { name: "Skribo", cat: "FANCIFUL", strat: "eo-skribo", why: "Esperanto skribo = Schrift; international-neutral", quality: "C" },
  { name: "Notera", cat: "ARBITRARY", strat: "sv-notera", why: "schwedisch notera = notieren; schlichtes Tastenwort", quality: "C" },
  { name: "Semio", cat: "FANCIFUL", strat: "gr-semeion", why: "semeion = Zeichen: Semiotik-Nähe (Zeichen und Bedeutung)", quality: "C" },

  // === S8: Trust/reliability Latin ===
  { name: "Veriso", cat: "FANCIFUL", strat: "lat-verus", why: "verus (wahr) + -iso: Wahrhaftigkeit", quality: "B" },
  { name: "Verus", cat: "ARBITRARY", strat: "lat-verus", why: "verus = wahr; klassisch, 5 Buchstaben", quality: "B" },
  { name: "Verita", cat: "FANCIFUL", strat: "lat-veritas", why: "veritas-Ableitung ohne religiöse Harvard-Anmutung", quality: "C" },
  { name: "Certus", cat: "ARBITRARY", strat: "lat-certus", why: "certus = sicher/fest: Verlässlichkeit", quality: "B" },
  { name: "Curava", cat: "FANCIFUL", strat: "lat-cura", why: "cura (Sorgfalt) + -ava: Pflege deiner Wissensgegenstände", quality: "B" },
  { name: "Pontea", cat: "FANCIFUL", strat: "lat-pons", why: "pons (Brücke) + -ea: die Brücke Moodle→Lokal→KI, generisch genug", quality: "A" },
  { name: "Sagena", cat: "ARBITRARY", strat: "lat-sagena", why: "sagena = Schleppnetz: sammeln statt jagen", quality: "C" },
  { name: "Sagita", cat: "FANCIFUL", strat: "lat-sagitta", why: "sagitta = Pfeil: Fokus/Termin-Findung", quality: "C" },

  // === S9: International coined (premium phonetics) ===
  { name: "Navira", cat: "FANCIFUL", strat: "coined-nav", why: "nav- (Navigation/Neu-) + -ira: Wege durchs Wissen", quality: "B" },
  { name: "Novira", cat: "FANCIFUL", strat: "coined-nov", why: "nova + -ira: frischer Klang, keine Bedeutung erzwungen", quality: "B" },
  { name: "Orvia", cat: "FANCIFUL", strat: "coined-ord", why: "ord-Klang + -via (Weg): Ordnung als Weg", quality: "B" },
  { name: "Eluna", cat: "FANCIFUL", strat: "coined-luna", why: "luna-Weichheit mit eigenem Vokal; Nacht-Studium-Anmutung", quality: "C", note: "WoW-Addon Eluna bekannt — prüfen" },
  { name: "Avina", cat: "FANCIFUL", strat: "coined", why: "weicher Vokalwechsel, kein Bedeutungsdruck", quality: "C" },
  { name: "Omira", cat: "FANCIFUL", strat: "coined", why: "omo (Rundung) + -ira; ruhiger Klang", quality: "C" },
  { name: "Tanova", cat: "FANCIFUL", strat: "coined", why: "ta + nova: dynamisch-neutral", quality: "C" },
  { name: "Veruna", cat: "FANCIFUL", strat: "coined-ver", why: "ver- (Wahr/Vertrauen-Anklang) + -una", quality: "C" },
  { name: "Virela", cat: "FANCIFUL", strat: "coined", why: "hell, 3 Silben, keine belastete Nähe", quality: "C" },
  { name: "Ovelia", cat: "FANCIFUL", strat: "coined", why: "ov-Weichheit; merkfähig", quality: "C" },
  { name: "Tavira", cat: "FANCIFUL", strat: "coined", why: "südländisch-hell; Stadtname PT existiert (Arbitrary-Prägung)", quality: "C" },
  { name: "Ondara", cat: "FANCIFUL", strat: "coined", why: "Wellen-Anmutung; neutral", quality: "C" },
  { name: "Candora", cat: "FANCIFUL", strat: "lat-candor", why: "candor = Glanz/Offenheit: Klarheit des Ausdrucks", quality: "B" },
  { name: "Serica", cat: "ARBITRARY", strat: "lat-serica", why: "serica = Seide: glatter, fließender Workflow", quality: "C" },
  { name: "Rivelo", cat: "FANCIFUL", strat: "it-rivelare", why: "rivelare = aufdecken/offenbaren: Wissen wird sichtbar", quality: "B" },
  { name: "Capira", cat: "FANCIFUL", strat: "lat-capere", why: "capere (fassen/erfassen) + -ira: Wissen erfassen", quality: "B" },

  // === S10: Code-alphabet metaphors ===
  { name: "Codessa", cat: "FANCIFUL", strat: "lat-codex", why: "codex + -essa: Buch-Tradition mit femininer Endung", quality: "B" },
  { name: "Arcova", cat: "FANCIFUL", strat: "lat-arca", why: "arca (Kasten) + -ova: dein eigener Kasten", quality: "B" },
  { name: "Pith", cat: "ARBITRARY", strat: "en-pith", why: "pith = das Mark/das Wesentliche (‚the pith of the matter‘)", quality: "B", note: "3–4 Buchstaben, Ausnahme nur wenn Domain stark" },
  { name: "Vela", cat: "ARBITRARY", strat: "la-vela", why: "vela = Segel (Konst. Vela): Fahrt/Wind-Anmutung", quality: "C" },
  { name: "Pyxis", cat: "ARBITRARY", strat: "la-pyxis", why: "pyxis = Kompass-Sternbild + Büchse: Navigation + Behältnis in einem", quality: "C" },

  // === S11: Legacy (R-NAME-01, unentschieden) — faire Neu-Bewertung ===
  { name: "Runensteg", cat: "SUGGESTIVE", strat: "legacy-rname01", why: "Vorlisten-Kandidat: Runen + Steg (Brücke); DE/EN lesbar, aber Länge 10", quality: "C", note: "Legacy: nur überleben, wenn Evidenz stark" },
  { name: "Foliofjord", cat: "SUGGESTIVE", strat: "legacy-rname01", why: "Vorlisten-Kandidat: Folie/Blatt + Fjord; Länge 10, ‚Folio‘-Feld besetzt", quality: "C", note: "Legacy" },
  { name: "BifrostLeaf", cat: "SUGGESTIVE", strat: "legacy-rname01", why: "Vorlisten-Kandidat: Bifröst-Design-Familie; CamelCase, Länge 10", quality: "C", note: "Legacy" },
];

// Sofort-Ausschluss (Stage 2): bekannte Marken/Produkte aus Vorwissen — dokumentiert, damit
// der Ausschluss reproduzierbar ist. Diese Liste ist ein Screening-Instrument, kein Register.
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
