// Single-pass HTML/XML tokenizer over untrusted input. Every character is
// consumed once, so unclosed tags, quotes or comments cannot cause quadratic
// work. Nothing is executed or rendered.

export type Token =
  | { type: "open"; name: string; attrs: Map<string, string>; selfClosing: boolean }
  | { type: "close"; name: string }
  /** `raw` marks script/style bodies; `literal` marks CDATA. Neither is entity-decoded. */
  | { type: "text"; text: string; raw: boolean; literal: boolean };

const RAW_ELEMENTS = new Set(["script", "style", "textarea", "title", "noscript"]);

/** Lowercases ASCII letters only, so indexes stay aligned with the input. */
export function asciiLower(s: string): string {
  return s.replace(/[A-Z]+/g, (m) => m.toLowerCase());
}

function isSpace(c: number): boolean {
  return c === 32 || (c >= 9 && c <= 13);
}

function isLetter(c: number): boolean {
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
}

/** Index after the tag or attribute name starting at i. */
function nameEnd(s: string, i: number): number {
  while (i < s.length) {
    const c = s.charCodeAt(i);
    if (isSpace(c) || c === 47 /* / */ || c === 62 /* > */) break;
    i++;
  }
  return i;
}

export function* tokenize(input: string, opts: { xml?: boolean } = {}): Generator<Token> {
  const xml = opts.xml ?? false;
  const lower = asciiLower(input);
  const n = input.length;
  const text = (value: string, raw = false, literal = false): Token => ({ type: "text", text: value, raw, literal });

  let i = 0;
  while (i < n) {
    const lt = input.indexOf("<", i);
    if (lt === -1) {
      yield text(input.slice(i));
      return;
    }
    if (lt > i) yield text(input.slice(i, lt));

    if (input.startsWith("<!--", lt)) {
      const end = input.indexOf("-->", lt + 4);
      if (end === -1) return;
      i = end + 3;
      continue;
    }
    if (xml && input.startsWith("<![CDATA[", lt)) {
      const end = input.indexOf("]]>", lt + 9);
      yield text(input.slice(lt + 9, end === -1 ? n : end), false, true);
      if (end === -1) return;
      i = end + 3;
      continue;
    }
    const next = input.charCodeAt(lt + 1);
    if (next === 33 /* ! */ || next === 63 /* ? */) {
      const gt = input.indexOf(">", lt + 2);
      if (gt === -1) return;
      i = gt + 1;
      continue;
    }
    if (next === 47 /* / */) {
      const end = nameEnd(input, lt + 2);
      const gt = input.indexOf(">", end);
      if (gt === -1) return;
      if (end > lt + 2) yield { type: "close", name: lower.slice(lt + 2, end) };
      i = gt + 1;
      continue;
    }
    if (!isLetter(next)) {
      yield text("<");
      i = lt + 1;
      continue;
    }

    let p = nameEnd(input, lt + 1);
    const name = lower.slice(lt + 1, p);
    const attrs = new Map<string, string>();
    let selfClosing = false;
    for (;;) {
      while (p < n && (isSpace(input.charCodeAt(p)) || input[p] === "/")) {
        selfClosing = input[p] === "/";
        p++;
      }
      if (p >= n) return; // unterminated tag: nothing after it can be a tag
      if (input[p] === ">") break;
      selfClosing = false;
      const start = p;
      p++;
      while (p < n && !isSpace(input.charCodeAt(p)) && input[p] !== "=" && input[p] !== "/" && input[p] !== ">") p++;
      const attr = lower.slice(start, p);
      while (p < n && isSpace(input.charCodeAt(p))) p++;
      let value = "";
      if (input[p] === "=") {
        p++;
        while (p < n && isSpace(input.charCodeAt(p))) p++;
        const quote = input[p];
        if (quote === '"' || quote === "'") {
          const end = input.indexOf(quote, p + 1);
          if (end === -1) return;
          value = input.slice(p + 1, end);
          p = end + 1;
        } else {
          const from = p;
          while (p < n && !isSpace(input.charCodeAt(p)) && input[p] !== ">") p++;
          value = input.slice(from, p);
        }
      }
      if (!attrs.has(attr)) attrs.set(attr, value);
    }
    i = p + 1;
    yield { type: "open", name, attrs, selfClosing };

    if (!xml && RAW_ELEMENTS.has(name)) {
      const needle = "</" + name;
      let close = lower.indexOf(needle, i);
      while (close !== -1) {
        const c = input.charCodeAt(close + needle.length);
        if (isSpace(c) || c === 47 || c === 62) break;
        close = lower.indexOf(needle, close + 1);
      }
      const body = input.slice(i, close === -1 ? n : close);
      if (body) yield text(body, name !== "title" && name !== "textarea", false);
      if (close === -1) return;
      i = close;
    }
  }
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", euro: "€", pound: "£", yen: "¥" };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]{1,8}|#[0-9]{1,8}|[a-z]{1,8});/gi, (m, e: string) => {
    const k = e.toLowerCase();
    if (!k.startsWith("#")) return ENTITIES[k] ?? m;
    const code = k.startsWith("#x") ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
  });
}
