/**
 * Lexical classification for the built-in analyzers.
 *
 * Why this exists: a rule that greps for a dangerous token also matches the token inside a
 * human-readable message ("forbidden eval() found in ..."), which is documentation, not a sink.
 * The first attempt at suppressing those used a per-line quote counter; that was wrong in both
 * directions. An apostrophe inside a block comment or a quote inside a regex literal left the
 * counter believing the rest of the line was a string, so a real sink on that line vanished — a
 * false negative created by a precision fix.
 *
 * `codeMask` therefore lexes the whole file once and returns a mask that is 1 where a character
 * is code and 0 where it belongs to a string, a comment or a regex literal. Template
 * interpolations `${ ... }` are code, because they are executed.
 *
 * Known limitation, deliberately accepted: a multi-line regex literal or an unterminated string
 * still confuses the mask locally. It can only make the analyzer *more* cautious within the
 * affected region, and the region ends at the next closing quote.
 */

const CHAR_BEFORE_REGEX = /[(,=:[!&|?{};+\-*%^~<>]/;
const KEYWORD_BEFORE_REGEX = /\b(?:return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await)\s*$/;

/** Mark [from, to) as not-code. */
function blank(mask, from, to) {
  const stop = Math.min(to, mask.length);
  for (let k = Math.max(0, from); k < stop; k += 1) mask[k] = 0;
}

export function codeMask(text) {
  const source = String(text ?? "");
  const mask = new Uint8Array(source.length + 1).fill(1);
  const braceStack = []; // brace depth at which each open `${` started
  let braceDepth = 0;
  let i = 0;
  let prevSignificant = "";

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];

    if (ch === "/" && next === "/") {
      const end = source.indexOf("\n", i);
      const stop = end === -1 ? source.length : end;
      blank(mask, i, stop);
      i = stop;
      continue;
    }

    if (ch === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end === -1 ? source.length : end + 2;
      blank(mask, i, stop);
      i = stop;
      continue;
    }

    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      const start = i;
      i += 1;
      let interpolated = false;
      let closed = false;
      while (i < source.length) {
        const c = source[i];
        if (c === "\\") {
          i += 2;
          continue;
        }
        if (quote === "`" && c === "$" && source[i + 1] === "{") {
          // The template text ends at the "$"; the "{" opens a code block.
          blank(mask, start, i + 1);
          braceStack.push(braceDepth);
          braceDepth += 1;
          i += 2;
          interpolated = true;
          break;
        }
        if (quote !== "`" && c === "\n") break;
        if (c === quote) {
          i += 1;
          closed = true;
          break;
        }
        i += 1;
      }
      if (interpolated) {
        prevSignificant = "`";
        continue;
      }
      blank(mask, start, closed ? i : Math.min(i, source.length));
      prevSignificant = quote;
      continue;
    }

    // End of a template interpolation: the rest of that template is string again.
    if (braceStack.length > 0 && ch === "}") {
      braceDepth -= 1;
      if (braceDepth === braceStack[braceStack.length - 1]) {
        braceStack.pop();
        const start = i + 1;
        i += 1;
        let closed = false;
        while (i < source.length) {
          const c = source[i];
          if (c === "\\") {
            i += 2;
            continue;
          }
          if (c === "$" && source[i + 1] === "{") {
            blank(mask, start, i + 1);
            braceStack.push(braceDepth);
            braceDepth += 1;
            i += 2;
            closed = false;
            break;
          }
          if (c === "`") {
            i += 1;
            closed = true;
            break;
          }
          i += 1;
        }
        if (!closed) blank(mask, start, Math.min(i, source.length));
        prevSignificant = "`";
        continue;
      }
    }

    if (ch === "/" && startsRegex(prevSignificant, source, i)) {
      const start = i;
      i += 1;
      let inClass = false;
      let closed = false;
      while (i < source.length) {
        const c = source[i];
        if (c === "\\") {
          i += 2;
          continue;
        }
        if (c === "[") inClass = true;
        else if (c === "]") inClass = false;
        else if (c === "/" && !inClass) {
          i += 1;
          closed = true;
          break;
        } else if (c === "\n") break;
        i += 1;
      }
      if (closed) blank(mask, start, i);
      prevSignificant = "/";
      continue;
    }

    if (!/\s/.test(ch)) prevSignificant = ch;
    i += 1;
  }
  return mask;
}

function startsRegex(prevSignificant, source, index) {
  if (prevSignificant === "") return true;
  if (CHAR_BEFORE_REGEX.test(prevSignificant)) return true;
  return KEYWORD_BEFORE_REGEX.test(source.slice(Math.max(0, index - 12), index));
}

/** True when `index` is inside a string, a comment or a regex literal. */
export function isNotCode(mask, index) {
  if (!mask) return false;
  return mask[index] === 0;
}
