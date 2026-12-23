// Google Merchant Center feed parser (RSS/Atom XML, CSV or TSV), linear time.

import { plainAmount } from "./html.ts";
import { decodeEntities, tokenize } from "./markup.ts";

export const MAX_FEED_CHARS = 10_000_000;
export const MAX_FEED_ROWS = 5000;
const MAX_FIELD_CHARS = 2000;
const MAX_DEPTH = 32;

export interface FeedRow {
  id: string | null;
  title: string | null;
  price: string | null;
  priceAmount: string | null;
  priceCurrency: string | null;
  availability: string | null;
  link: string | null;
  brand: string | null;
  gtin: string | null;
  mpn: string | null;
  shipping: string | null;
  description: string | null;
  image: string | null;
}

export interface FeedParseResult {
  format: "xml" | "csv" | "tsv";
  rows: FeedRow[];
  truncated: boolean;
}

type RawRow = Omit<FeedRow, "priceAmount" | "priceCurrency">;

export function parseFeed(payload: string): FeedParseResult {
  const text = (payload ?? "").slice(0, MAX_FEED_CHARS).replace(/^\uFEFF/, "").trim();
  if (text.startsWith("<")) return { format: "xml", ...parseXmlFeed(text) };
  const newline = text.indexOf("\n");
  const firstLine = newline === -1 ? text : text.slice(0, newline);
  const tsv = firstLine.split("\t").length > firstLine.split(",").length;
  return { format: tsv ? "tsv" : "csv", ...parseDelimitedFeed(text, tsv ? "\t" : ",") };
}

const ISO_CURRENCIES: Set<string> | null =
  typeof Intl !== "undefined" && typeof Intl.supportedValuesOf === "function" ? new Set(Intl.supportedValuesOf("currency")) : null;

const CURRENCY_SYMBOLS: Array<[string, string]> = [["US$", "USD"], ["HK$", "HKD"], ["NT$", "TWD"], ["€", "EUR"], ["£", "GBP"]];

/** Splits "380.00 HKD", "HKD 380", "US$64" or "19,99 EUR" into amount and ISO currency. "$64" has no currency. */
export function splitPrice(raw: string | null): { amount: string | null; currency: string | null } {
  if (!raw) return { amount: null, currency: null };
  const s = raw.trim().slice(0, 100).toUpperCase();
  const written = /\d{1,3}(?:\s\d{3})+(?!\d)(?:[.,]\d+)?|\d(?:[\d.,'’]*\d)?/.exec(s)?.[0];
  const amount = written ? plainAmount(written) : null;
  const code = (s.match(/\b[A-Z]{3}\b/g) ?? []).find((c) => !ISO_CURRENCIES || ISO_CURRENCIES.has(c)) ?? null;
  const symbol = CURRENCY_SYMBOLS.find(([k]) => s.includes(k));
  return { amount, currency: code ?? symbol?.[1] ?? null };
}

function makeRow(r: RawRow): FeedRow {
  const { amount, currency } = splitPrice(r.price);
  return { ...r, priceAmount: amount, priceCurrency: currency };
}

function parseXmlFeed(xml: string): { rows: FeedRow[]; truncated: boolean } {
  const rows: FeedRow[] = [];
  let truncated = false;
  let fields: Map<string, string> | null = null;
  let stack: Array<{ name: string; text: string }> = [];

  const finish = (f: Map<string, string>): FeedRow => {
    const get = (...names: string[]) => names.map((n) => f.get(n)).find((v) => v) ?? null;
    const shipping = [get("g:shipping/g:country"), get("g:shipping/g:service"), get("g:shipping/g:price")].filter(Boolean).join(":");
    return makeRow({
      id: get("g:id", "id"),
      title: get("g:title", "title"),
      price: get("g:price", "price"),
      availability: get("g:availability", "availability"),
      link: get("g:link", "link", "@href"),
      brand: get("g:brand", "brand"),
      gtin: get("g:gtin", "gtin"),
      mpn: get("g:mpn", "mpn"),
      shipping: shipping || (f.has("g:shipping") ? "declared" : null),
      description: get("g:description", "description", "summary"),
      image: get("g:image_link", "image_link"),
    });
  };

  for (const t of tokenize(xml, { xml: true })) {
    if (t.type === "open" && (t.name === "item" || t.name === "entry")) {
      if (rows.length >= MAX_FEED_ROWS) {
        truncated = true;
        break;
      }
      fields = new Map();
      stack = [];
      continue;
    }
    if (!fields) continue;
    if (t.type === "open") {
      const href = t.name === "link" ? t.attrs.get("href") : undefined;
      if (href && !fields.has("@href")) fields.set("@href", decodeEntities(href).trim());
      if (!t.selfClosing && stack.length < MAX_DEPTH) stack.push({ name: t.name, text: "" });
    } else if (t.type === "text") {
      const v = t.literal ? t.text : decodeEntities(t.text);
      for (const el of stack) if (el.text.length < MAX_FIELD_CHARS) el.text += v.slice(0, MAX_FIELD_CHARS - el.text.length);
    } else if (t.name === "item" || t.name === "entry") {
      rows.push(finish(fields));
      fields = null;
    } else {
      let i = stack.length - 1;
      while (i >= 0 && stack[i]!.name !== t.name) i--;
      if (i < 0) continue;
      const el = stack[i]!;
      const key = i > 0 && stack[i - 1]!.name === "g:shipping" ? `g:shipping/${el.name}` : el.name;
      const value = el.text.trim();
      if ((value || el.name === "g:shipping") && !fields.get(key)) fields.set(key, value);
      stack.length = i;
    }
  }
  return { rows, truncated };
}

/** RFC 4180 parser: quoted fields, doubled quotes, delimiters and newlines inside quotes. */
export function parseDelimited(text: string, delimiter = ","): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (inQuotes) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else inQuotes = false;
      continue;
    }
    if (c === '"' && field === "") inQuotes = true;
    else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      out.push(row);
      row = [];
      field = "";
      if (out.length > MAX_FEED_ROWS + 2) break;
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    out.push(row);
  }
  return out.filter((r) => r.some((f) => f.trim() !== ""));
}

const HEADER_ALIASES: Record<string, keyof RawRow> = {
  id: "id",
  item_id: "id",
  sku: "id",
  title: "title",
  name: "title",
  price: "price",
  availability: "availability",
  link: "link",
  url: "link",
  brand: "brand",
  gtin: "gtin",
  mpn: "mpn",
  shipping: "shipping",
  description: "description",
  image_link: "image",
};

function parseDelimitedFeed(text: string, delimiter: string): { rows: FeedRow[]; truncated: boolean } {
  const table = parseDelimited(text, delimiter);
  if (table.length < 2) return { rows: [], truncated: false };
  const columns = table[0]!.map((h) => {
    const key = h.trim().toLowerCase().replace(/^g:/, "").replace(/\s+/g, "_");
    return Object.prototype.hasOwnProperty.call(HEADER_ALIASES, key) ? HEADER_ALIASES[key]! : null;
  });
  const body = table.slice(1);
  const rows = body.slice(0, MAX_FEED_ROWS).map((cells) => {
    const rec: RawRow = {
      id: null, title: null, price: null, availability: null, link: null, brand: null,
      gtin: null, mpn: null, shipping: null, description: null, image: null,
    };
    columns.forEach((key, i) => {
      if (key && rec[key] === null) rec[key] = (cells[i] ?? "").trim().slice(0, MAX_FIELD_CHARS) || null;
    });
    return makeRow(rec);
  });
  return { rows, truncated: body.length > MAX_FEED_ROWS };
}
