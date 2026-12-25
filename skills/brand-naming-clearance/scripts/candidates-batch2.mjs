// R-NAME-02 — Stage 1b candidate pool (second generation, after Stage-5 mass elimination).
// Pattern learned from evidence: short classical words (5-6 letters) are heavily mined;
// survivors are longer coined blends (root + distinctive ending), 7-9 letters, one word,
// not plain Latin nouns. Rationale documented per candidate.

export const CANDIDATES = [
  // === A: knowledge-root blends (scivona pattern) ===
  { name: "Scivella", cat: "FANCIFUL", strat: "lat-scire", why: "scire + -vella: knowledge root with a soft, memorable ending", quality: "A" },
  { name: "Scivane", cat: "FANCIFUL", strat: "lat-scire", why: "scire + -vane: clearly audible, no known proximity", quality: "B" },
  { name: "Scivion", cat: "FANCIFUL", strat: "lat-scire", why: "scire + -vion: technical-sounding without a tech cliché", quality: "B" },
  { name: "Sciora", cat: "FANCIFUL", strat: "lat-scire", why: "sci root + -ora", quality: "B" },
  { name: "Noscova", cat: "FANCIFUL", strat: "lat-noscere", why: "noscere + -ova: getting to know, fresh", quality: "B" },
  { name: "Nosvera", cat: "FANCIFUL", strat: "lat-noscere", why: "noscere + -vera (true): recognized = understood", quality: "B" },
  { name: "Cognaria", cat: "FANCIFUL", strat: "lat-cognoscere", why: "cognoscere + -aria: place of knowing", quality: "B" },
  { name: "Cognova", cat: "FANCIFUL", strat: "lat-cognoscere", why: "cognoscere + nova: understand anew", quality: "B" },
  { name: "Cognora", cat: "FANCIFUL", strat: "lat-cognoscere", why: "cogn- + -ora", quality: "B" },
  { name: "Memovia", cat: "FANCIFUL", strat: "lat-memoria", why: "memoria + via: the path of memory", quality: "A" },
  { name: "Mnemira", cat: "FANCIFUL", strat: "gr-mneme", why: "Mneme + -ira: place of memory, distinctive", quality: "A" },
  { name: "Mnemara", cat: "FANCIFUL", strat: "gr-mneme", why: "Mneme + -ara", quality: "B" },
  { name: "Notavia", cat: "FANCIFUL", strat: "lat-nota", why: "nota + via: the path of notes", quality: "A" },
  { name: "Notessa", cat: "FANCIFUL", strat: "lat-nota", why: "nota + -essa", quality: "B" },
  { name: "Scribia", cat: "FANCIFUL", strat: "lat-scriba", why: "scriba (scribe) + -ia", quality: "B" },
  { name: "Scrivara", cat: "FANCIFUL", strat: "lat-scriba", why: "scriba + -vara", quality: "B" },
  { name: "Archessa", cat: "FANCIFUL", strat: "gr-archeion", why: "archive + -essa: the archive, feminine-soft", quality: "B" },
  { name: "Ordavia", cat: "FANCIFUL", strat: "lat-ordo", why: "ordo + via: the path of order", quality: "B" },
  { name: "Ordiva", cat: "FANCIFUL", strat: "lat-ordo", why: "ordo + -iva: ordering", quality: "B" },
  { name: "Klarenta", cat: "FANCIFUL", strat: "de-klar", why: "klar + -enta: clarity as an independent word", quality: "B" },
  { name: "Lumessa", cat: "FANCIFUL", strat: "lat-lumen", why: "lumen + -essa: light over the notes", quality: "B" },
  { name: "Sagiora", cat: "FANCIFUL", strat: "lat-sagire", why: "sagire (perceive sharply) + -ora", quality: "B" },
  { name: "Sagaria", cat: "FANCIFUL", strat: "lat-sagire", why: "sagire + -aria", quality: "B" },
  { name: "Docessa", cat: "FANCIFUL", strat: "lat-docere", why: "docere + -essa (broader than ‘school’)", quality: "C" },
  { name: "Videnza", cat: "FANCIFUL", strat: "lat-videre", why: "videre (to see) + -enza: visibility of knowledge", quality: "B" },
  { name: "Gnosira", cat: "FANCIFUL", strat: "gr-gnosis", why: "gnosis + -ira", quality: "B" },
  { name: "Lexoria", cat: "FANCIFUL", strat: "gr-lexis", why: "lexis + -oria: the lexicon as a place", quality: "B" },
  { name: "Libessa", cat: "FANCIFUL", strat: "lat-liber", why: "liber (book/free) + -essa", quality: "B" },
  { name: "Nectara", cat: "FANCIFUL", strat: "lat-nectar", why: "nectar: the sweet core, essence", quality: "B" },
  { name: "Pontessa", cat: "FANCIFUL", strat: "lat-pons", why: "pons (bridge) + -essa", quality: "B" },

  // === B: German-root coined blends ===
  { name: "Denkara", cat: "FANCIFUL", strat: "de-denken", why: "denken + -ara: pronounceable in German, internationally viable", quality: "A" },
  { name: "Denkora", cat: "FANCIFUL", strat: "de-denken", why: "denken + -ora", quality: "B" },
  { name: "Merkara", cat: "FANCIFUL", strat: "de-merken", why: "merken + -ara: retain, remember", quality: "B" },
  { name: "Kenessa", cat: "FANCIFUL", strat: "de-kennen", why: "kennen + -essa", quality: "B" },
  { name: "Denkstube", cat: "SUGGESTIVE", strat: "de-komp", why: "Denk-Stube: a quiet room for working", quality: "C", note: "9 letters" },
  { name: "Merkwelt", cat: "SUGGESTIVE", strat: "de-komp", why: "Merk-Welt: your world of retention", quality: "C" },
  { name: "Denkwelt", cat: "SUGGESTIVE", strat: "de-komp", why: "Denk-Welt", quality: "C", note: "semi-descriptive" },
  { name: "Klarblick", cat: "SUGGESTIVE", strat: "de-komp", why: "Klar-Blick: overview", quality: "C", note: "semi-descriptive" },

  // === C: clean abstract coined (distinctive phonetics) ===
  { name: "Vionara", cat: "FANCIFUL", strat: "coined", why: "full, warm sound without pressure of meaning", quality: "C" },
  { name: "Sorenza", cat: "FANCIFUL", strat: "coined", why: "bright three-syllable form", quality: "C" },
  { name: "Navessa", cat: "FANCIFUL", strat: "coined", why: "nav- (navigation) + -essa", quality: "C" },
  { name: "Norvella", cat: "FANCIFUL", strat: "coined", why: "nova + -ella: newness, soft", quality: "C" },
  { name: "Selvara", cat: "FANCIFUL", strat: "coined", why: "selv- (self) + -ara: independence", quality: "C" },
  { name: "Norava", cat: "FANCIFUL", strat: "coined", why: "Nordic-bright sound", quality: "C" },
  { name: "Mirava", cat: "FANCIFUL", strat: "coined", why: "mira (wonderful) + -ava", quality: "C" },
  { name: "Sagora", cat: "FANCIFUL", strat: "lat-sagire", why: "sagire + -ora", quality: "C" },
  { name: "Corvessa", cat: "FANCIFUL", strat: "lat-corvus", why: "corvus (raven): Huginn & Muninn = thought & memory", quality: "B" },
  { name: "Nordlume", cat: "FANCIFUL", strat: "hybrid", why: "nord + lumen: northern light over the material", quality: "C" },
  { name: "Novessa", cat: "FANCIFUL", strat: "coined", why: "nova + -essa", quality: "C" },
];

export const KNOWN_TAKEN = [
  "sciva", "mnemora", "mnemova", "noscera", "armarium", "noeto", "codessa", "incipit",
  "scholia", "kastalia", "cognovia", "klarova", "denkart", "tenke", "nosco", "sapira",
  "sagio", "cogneo", "reperio", "ordna", "vidora", "ordessa", "odessa", "merakava",
];
