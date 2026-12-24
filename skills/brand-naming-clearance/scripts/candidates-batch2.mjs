// R-NAME-02 — Stage 1b candidate pool (second generation, after Stage-5 mass elimination).
// Pattern learned from evidence: short classical words (5-6 letters) are heavily mined;
// survivors are longer coined blends (root + distinctive ending), 7-9 letters, one word,
// not plain Latin nouns. Rationale documented per candidate.

export const CANDIDATES = [
  // === A: knowledge-root blends (scivona pattern) ===
  { name: "Scivella", cat: "FANCIFUL", strat: "lat-scire", why: "scire + -vella: Wissens-Wurzel mit weicher, merkfähiger Endung", quality: "A" },
  { name: "Scivane", cat: "FANCIFUL", strat: "lat-scire", why: "scire + -vane: klar hörbar, keine bekannte Nähe", quality: "B" },
  { name: "Scivion", cat: "FANCIFUL", strat: "lat-scire", why: "scire + -vion: technisch klingend ohne Tech-Klischee", quality: "B" },
  { name: "Sciora", cat: "FANCIFUL", strat: "lat-scire", why: "sci-Wurzel + -ora", quality: "B" },
  { name: "Noscova", cat: "FANCIFUL", strat: "lat-noscere", why: "noscere + -ova: kennenlernen, frisch", quality: "B" },
  { name: "Nosvera", cat: "FANCIFUL", strat: "lat-noscere", why: "noscere + -vera (wahr): erkannt = verstanden", quality: "B" },
  { name: "Cognaria", cat: "FANCIFUL", strat: "lat-cognoscere", why: "cognoscere + -aria: Ort des Erkennens", quality: "B" },
  { name: "Cognova", cat: "FANCIFUL", strat: "lat-cognoscere", why: "cognoscere + nova: neu verstehen", quality: "B" },
  { name: "Cognora", cat: "FANCIFUL", strat: "lat-cognoscere", why: "cogn- + -ora", quality: "B" },
  { name: "Memovia", cat: "FANCIFUL", strat: "lat-memoria", why: "memoria + via: der Weg des Gedächtnisses", quality: "A" },
  { name: "Mnemira", cat: "FANCIFUL", strat: "gr-mneme", why: "Mneme + -ira: Gedächtnis-Ort, distinct", quality: "A" },
  { name: "Mnemara", cat: "FANCIFUL", strat: "gr-mneme", why: "Mneme + -ara", quality: "B" },
  { name: "Notavia", cat: "FANCIFUL", strat: "lat-nota", why: "nota + via: der Weg der Notizen", quality: "A" },
  { name: "Notessa", cat: "FANCIFUL", strat: "lat-nota", why: "nota + -essa", quality: "B" },
  { name: "Scribia", cat: "FANCIFUL", strat: "lat-scriba", why: "scriba (Schreiber) + -ia", quality: "B" },
  { name: "Scrivara", cat: "FANCIFUL", strat: "lat-scriba", why: "scriba + -vara", quality: "B" },
  { name: "Archessa", cat: "FANCIFUL", strat: "gr-archeion", why: "archiv + -essa: das Archiv, weiblich-weich", quality: "B" },
  { name: "Ordavia", cat: "FANCIFUL", strat: "lat-ordo", why: "ordo + via: der Weg der Ordnung", quality: "B" },
  { name: "Ordiva", cat: "FANCIFUL", strat: "lat-ordo", why: "ordo + -iva: ordnend", quality: "B" },
  { name: "Klarenta", cat: "FANCIFUL", strat: "de-klar", why: "klar + -enta: Klarheit als Eigenwort", quality: "B" },
  { name: "Lumessa", cat: "FANCIFUL", strat: "lat-lumen", why: "lumen + -essa: Licht über den Notizen", quality: "B" },
  { name: "Sagiora", cat: "FANCIFUL", strat: "lat-sagire", why: "sagire (scharf wahrnehmen) + -ora", quality: "B" },
  { name: "Sagaria", cat: "FANCIFUL", strat: "lat-sagire", why: "sagire + -aria", quality: "B" },
  { name: "Docessa", cat: "FANCIFUL", strat: "lat-docere", why: "docere + -essa (breiter als ‚Schule‘)", quality: "C" },
  { name: "Videnza", cat: "FANCIFUL", strat: "lat-videre", why: "videre (sehen) + -enza: Sichtbarkeit des Wissens", quality: "B" },
  { name: "Gnosira", cat: "FANCIFUL", strat: "gr-gnosis", why: "gnosis + -ira", quality: "B" },
  { name: "Lexoria", cat: "FANCIFUL", strat: "gr-lexis", why: "lexis + -oria: das Lexikon als Ort", quality: "B" },
  { name: "Libessa", cat: "FANCIFUL", strat: "lat-liber", why: "liber (Buch/frei) + -essa", quality: "B" },
  { name: "Nectara", cat: "FANCIFUL", strat: "lat-nectar", why: "nectar: der süße Kern, Essenz", quality: "B" },
  { name: "Pontessa", cat: "FANCIFUL", strat: "lat-pons", why: "pons (Brücke) + -essa", quality: "B" },

  // === B: German-root coined blends ===
  { name: "Denkara", cat: "FANCIFUL", strat: "de-denken", why: "denken + -ara: DE-aussprechbar, international tragfähig", quality: "A" },
  { name: "Denkora", cat: "FANCIFUL", strat: "de-denken", why: "denken + -ora", quality: "B" },
  { name: "Merkara", cat: "FANCIFUL", strat: "de-merken", why: "merken + -ara: behalten, erinnern", quality: "B" },
  { name: "Kenessa", cat: "FANCIFUL", strat: "de-kennen", why: "kennen + -essa", quality: "B" },
  { name: "Denkstube", cat: "SUGGESTIVE", strat: "de-komp", why: "Denk-Stube: der ruhige Raum zum Arbeiten", quality: "C", note: "9 Buchstaben" },
  { name: "Merkwelt", cat: "SUGGESTIVE", strat: "de-komp", why: "Merk-Welt: deine Welt des Behaltens", quality: "C" },
  { name: "Denkwelt", cat: "SUGGESTIVE", strat: "de-komp", why: "Denk-Welt", quality: "C", note: "semideskriptiv" },
  { name: "Klarblick", cat: "SUGGESTIVE", strat: "de-komp", why: "Klar-Blick: Überblick", quality: "C", note: "semideskriptiv" },

  // === C: clean abstract coined (distinctive phonetics) ===
  { name: "Vionara", cat: "FANCIFUL", strat: "coined", why: "voller, warmer Klang ohne Bedeutungsdruck", quality: "C" },
  { name: "Sorenza", cat: "FANCIFUL", strat: "coined", why: "helle 3-Silben-Form", quality: "C" },
  { name: "Navessa", cat: "FANCIFUL", strat: "coined", why: "nav- (Navigation) + -essa", quality: "C" },
  { name: "Norvella", cat: "FANCIFUL", strat: "coined", why: "nova + -ella: Neuheit, weich", quality: "C" },
  { name: "Selvara", cat: "FANCIFUL", strat: "coined", why: "selv- (selbst) + -ara: Eigenständigkeit", quality: "C" },
  { name: "Norava", cat: "FANCIFUL", strat: "coined", why: "nordisch-heller Klang", quality: "C" },
  { name: "Mirava", cat: "FANCIFUL", strat: "coined", why: "mira (wunderbar) + -ava", quality: "C" },
  { name: "Sagora", cat: "FANCIFUL", strat: "lat-sagire", why: "sagire + -ora", quality: "C" },
  { name: "Corvessa", cat: "FANCIFUL", strat: "lat-corvus", why: "corvus (Rabe): Huginn & Muninn = Gedanke & Gedächtnis", quality: "B" },
  { name: "Nordlume", cat: "FANCIFUL", strat: "hybrid", why: "nord + lumen: nördliches Licht über dem Material", quality: "C" },
  { name: "Novessa", cat: "FANCIFUL", strat: "coined", why: "nova + -essa", quality: "C" },
];

export const KNOWN_TAKEN = [
  "sciva", "mnemora", "mnemova", "noscera", "armarium", "noeto", "codessa", "incipit",
  "scholia", "kastalia", "cognovia", "klarova", "denkart", "tenke", "nosco", "sapira",
  "sagio", "cogneo", "reperio", "ordna", "vidora", "ordessa", "odessa", "merakava",
];
