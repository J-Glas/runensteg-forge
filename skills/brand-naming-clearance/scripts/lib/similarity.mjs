// Deterministic string/phonetic similarity toolkit for R-NAME-02.
// Reference implementations (no dependencies): Levenshtein, Damerau-Levenshtein,
// Jaro-Winkler, character n-grams, Double Metaphone (compact), Cologne Phonetics (Kölner Phonetik).

export function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  let cur = new Array(n + 1);
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[n];
}

export function damerauLevenshtein(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  const d = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) d[i][0] = i;
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

export function jaroWinkler(a, b) {
  if (a === b) return 1;
  const la = a.length, lb = b.length;
  if (!la || !lb) return 0;
  const window = Math.max(0, Math.floor(Math.max(la, lb) / 2) - 1);
  const aFlags = new Array(la).fill(false);
  const bFlags = new Array(lb).fill(false);
  let matches = 0;
  for (let i = 0; i < la; i++) {
    const start = Math.max(0, i - window);
    const end = Math.min(lb, i + window + 1);
    for (let j = start; j < end; j++) {
      if (!bFlags[j] && a[i] === b[j]) { aFlags[i] = bFlags[j] = true; matches++; break; }
    }
  }
  if (!matches) return 0;
  let k = 0, transpositions = 0;
  for (let i = 0; i < la; i++) {
    if (aFlags[i]) {
      let j = k;
      while (j < lb && !bFlags[j]) j++;
      if (a[i] !== b[j]) transpositions++;
      k = j + 1;
    }
  }
  transpositions /= 2;
  const jaro = (matches / la + matches / lb + (matches - transpositions) / matches) / 3;
  let prefix = 0;
  const maxPrefix = Math.min(4, la, lb);
  while (prefix < maxPrefix && a[prefix] === b[prefix]) prefix++;
  return jaro + prefix * 0.1 * (1 - jaro);
}

export function ngramSimilarity(a, b, n = 2) {
  const grams = (s) => {
    const map = new Map();
    for (let i = 0; i <= s.length - n; i++) {
      const g = s.slice(i, i + n);
      map.set(g, (map.get(g) || 0) + 1);
    }
    return map;
  };
  const ga = grams(a), gb = grams(b);
  if (!ga.size || !gb.size) return 0;
  let overlap = 0, total = 0;
  for (const [g, c] of ga) { total += c; overlap += Math.min(c, gb.get(g) || 0); }
  for (const c of gb.values()) total += c;
  return (2 * overlap) / total;
}

// Compact Double Metaphone (primary code only, common cases) — sufficient as a triage lens.
const DM_RULES = {
  initial: [
    [/^kn/, "N"], [/^gn/, "N"], [/^pn/, "N"], [/^wr/, "R"], [/^ps/, "S"], [/^x/, "S"],
    [/^wh/, "W"], [/^w/, "W"],
  ],
  before: [
    [/^b(?=[^b])/, null, { beforeVowel: "P" }],
  ],
};
const VOWELS = "AEIOUY";

export function doubleMetaphonePrimary(word) {
  let s = word.toUpperCase().replace(/[^A-Z]/g, "");
  if (!s) return "";
  for (const [re, code] of DM_RULES.initial) if (re.test(s)) { s = s.replace(re, "") + (code ?? ""); return dmCore(code ? code : "", s); }
  return dmCore("", s);
}

function dmCore(prefix, s) {
  let out = prefix || "";
  let prev = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i], n = s[i + 1], n2 = s[i + 2];
    const isVowel = VOWELS.includes(c);
    if (c === prev && c !== "H" && c !== "C") { prev = c; continue; }
    switch (c) {
      case "B": case "P": case "F": case "V": out += c === "P" ? "P" : c; break;
      case "C": out += /[IEHY]/.test(n || "") ? "S" : "K"; break;
      case "K": case "Q": out += "K"; break;
      case "G": case "J": out += "J"; break;
      case "D": case "T": out += "T"; break;
      case "L": case "R": case "M": case "N": out += c; break;
      case "S": case "X": case "Z": out += "S"; break;
      case "H": if (i === 0 || VOWELS.includes(s[i - 1] || "")) out += "H"; break;
      case "W": if (VOWELS.includes(s[i - 1] || "")) out += "W"; break;
      case "Y": if (VOWELS.includes(s[i - 1] || "")) out += "Y"; break;
      default: if (isVowel && i === 0) out += "A";
    }
    prev = c;
  }
  return out;
}

// Kölner Phonetik (Cologne Phonetics) — canonical German phonetic index.
const COLOGNE = {
  A: "0", E: "0", I: "0", J: "0", O: "0", U: "0", V: "0", Y: "0",
  B: "1", P: "1", F: "1", W: "1",
  G: "2", K: "2", Q: "2", X: "2", S: "8", Z: "8",
  D: "3", T: "3",
  L: "5", M: "6", N: "7", R: "9",
  C: null, H: null,
};

export function colognePhonetics(word) {
  const s = word.toUpperCase().replace(/[^A-ZÄÖÜ]/g, "");
  if (!s) return "";
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i], prev = s[i - 1] || "", next = s[i + 1] || "";
    let code;
    if (c === "Ä") code = "0";
    else if (c === "Ö") code = "0";
    else if (c === "Ü") code = "0";
    else if (c === "H") code = null;
    else if (c === "C") {
      if (i === 0) code = /[AHKLOQUX]/.test(next) ? "4" : "8";
      else if (/[SZX]/.test(prev)) code = "8";
      else if (/[AHOUKQX]/.test(next)) code = "4";
      else code = "8";
    } else code = COLOGNE[c] ?? null;
    if (code === null) continue;
    if (out === "" && code === "0") continue;
    if (out.slice(-1) !== code) out += code;
  }
  return out;
}

export function normalize(name) {
  return String(name).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

// Variant generation for similarity research (Mission §15).
export function variants(name) {
  const s = normalize(name);
  const letters = "abcdefghijklmnopqrstuvwxyz";
  const out = new Set();
  out.add(s);
  // single-character substitutions, deletions, insertions, transpositions
  for (let i = 0; i < s.length; i++) {
    out.add(s.slice(0, i) + s.slice(i + 1)); // deletion
    for (const ch of letters) out.add(s.slice(0, i) + ch + s.slice(i + 1)); // substitution
    for (const ch of letters) out.add(s.slice(0, i) + ch + s.slice(i)); // insertion
  }
  for (let i = 0; i < s.length - 1; i++) {
    out.add(s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2)); // transposition
  }
  // common vowel confusions + doubling
  const vowelSwaps = { a: ["e", "i", "u"], e: ["a", "i"], i: ["y", "e"], o: ["u", "e"], u: ["o"], y: ["i"] };
  for (let i = 0; i < s.length; i++) {
    const alts = vowelSwaps[s[i]];
    if (alts) for (const v of alts) out.add(s.slice(0, i) + v + s.slice(i + 1));
  }
  // k/c and ph/f equivalences
  out.add(s.replace(/k/g, "c"));
  out.add(s.replace(/c/g, "k"));
  out.add(s.replace(/ph/g, "f").replace(/f/g, "ph"));
  out.add(s.replace(/z/g, "s"));
  out.add(s.replace(/s/g, "z"));
  // singular/plural + de/en endings
  out.add(s + "s");
  out.add(s + "e");
  out.add(s.endsWith("e") ? s.slice(0, -1) : s);
  out.add(s.endsWith("s") ? s.slice(0, -1) : s);
  out.add(s.endsWith("a") ? s.slice(0, -1) + "um" : s);
  out.add(s.endsWith("um") ? s.slice(0, -2) + "a" : s);
  out.add(s.endsWith("o") ? s.slice(0, -1) + "a" : s);
  out.add(s.endsWith("a") ? s.slice(0, -1) + "o" : s);
  // hyphenated + spaced forms
  out.add(s.slice(0, Math.ceil(s.length / 2)) + "-" + s.slice(Math.ceil(s.length / 2)));
  // spelling of pronunciation: ee/ie/ey, double letters
  out.add(s.replace(/i/g, "y"));
  out.add(s.replace(/y/g, "i"));
  out.add(s.replace(/ee/g, "ie").replace(/ie/g, "ee"));
  // remove anything that equals the original or is empty
  out.delete("");
  return [...out].filter((v) => v !== s);
}

export const SIM_FUNCS = { levenshtein, damerauLevenshtein, jaroWinkler, ngramSimilarity, doubleMetaphonePrimary, colognePhonetics };
