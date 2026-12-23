// HTML signals, JSON-LD, visible prices, platform fingerprint and XML sitemaps.
// All of it runs on the single-pass tokenizer, in linear time.

import type { Platform } from "../types.ts";
import { decodeEntities, tokenize } from "./markup.ts";

export const MAX_HTML_CHARS = 3_000_000;

export interface JsonLdBlock {
  index: number;
  ok: boolean;
  error: string | null;
  data: unknown;
}

export interface ProductObservation {
  name: string | null;
  sku: string | null;
  gtin: string | null;
  mpn: string | null;
  brand: string | null;
  url: string | null;
  image: string | null;
  description: string | null;
  price: string | null;
  /** The highest price, when the data gives a range. `price` is then the lowest. */
  priceTo?: string;
  priceCurrency: string | null;
  availability: string | null;
  hasOffer: boolean;
  hasShipping: boolean;
  hasReturnPolicy: boolean;
}

export interface VisiblePrice {
  raw: string;
  amount: number;
  currency: string | null;
  /** Another reading is possible ("1 299" is 1299, or 299 after something else), so this can't show that a price is wrong. */
  unsure?: true;
}

export type PriceAlignment = "aligned" | "mismatch" | "unknown";

export interface HtmlDocument {
  title: string | null;
  metaDescription: string | null;
  metaRobots: string[];
  canonical: string | null;
  hreflang: Array<{ lang: string; href: string }>;
  h1: string[];
  paragraphs: string[];
  visibleText: string;
  scriptCount: number;
  hasAppRoot: boolean;
  ogType: string | null;
  siteName: string | null;
  generators: string[];
  jsonLd: JsonLdBlock[];
  anchors: string[];
}

const APP_ROOT_IDS = new Set(["root", "app", "__next", "__nuxt", "svelte", "app-root"]);
const BLOCK_ELEMENTS = new Set([
  "address", "article", "aside", "blockquote", "div", "dl", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6",
  "header", "hr", "main", "nav", "ol", "p", "pre", "section", "table", "ul",
]);

function cleanLdBody(raw: string): string {
  let s = raw.trim();
  if (s.startsWith("<!--")) s = s.slice(4).trim();
  if (s.endsWith("-->")) s = s.slice(0, -3).trim();
  if (s.startsWith("//")) {
    const r = s.slice(2).trimStart();
    if (r.startsWith("<![CDATA[")) s = r.slice(9).trim();
  }
  if (s.endsWith("]]>")) {
    const r = s.slice(0, -3).trimEnd();
    if (r.endsWith("//")) s = r.slice(0, -2).trim();
  }
  return s;
}

const collapse = (s: string): string => s.replace(/\s+/g, " ").trim();

export function parseHtml(html: string): HtmlDocument {
  const doc: HtmlDocument = {
    title: null,
    metaDescription: null,
    metaRobots: [],
    canonical: null,
    hreflang: [],
    h1: [],
    paragraphs: [],
    visibleText: "",
    scriptCount: 0,
    hasAppRoot: false,
    ogType: null,
    siteName: null,
    generators: [],
    jsonLd: [],
    anchors: [],
  };
  const visible: string[] = [];
  let inTitle = false;
  let inLdJson = false;
  let hidden = 0;
  let svg = 0;
  let h1: string | null = null;
  let para: string | null = null;

  const endH1 = () => {
    if (h1 !== null && doc.h1.length < 50) {
      const v = collapse(h1);
      if (v) doc.h1.push(v);
    }
    h1 = null;
  };
  const endPara = () => {
    if (para !== null && doc.paragraphs.length < 200) {
      const v = collapse(para);
      if (v) doc.paragraphs.push(v);
    }
    para = null;
  };
  const addBlock = (body: string) => {
    if (doc.jsonLd.length >= 100) return;
    const index = doc.jsonLd.length;
    try {
      doc.jsonLd.push({ index, ok: true, error: null, data: JSON.parse(cleanLdBody(body)) });
    } catch {
      doc.jsonLd.push({ index, ok: false, error: "invalid JSON", data: null });
    }
  };

  for (const t of tokenize((html ?? "").slice(0, MAX_HTML_CHARS))) {
    if (t.type === "text") {
      if (inLdJson) {
        addBlock(t.text);
        inLdJson = false;
        continue;
      }
      if (t.raw) continue;
      if (inTitle) {
        if (doc.title === null) doc.title = collapse(decodeEntities(t.text)).slice(0, 500) || null;
        continue;
      }
      if (hidden > 0) continue;
      const v = decodeEntities(t.text);
      visible.push(v);
      if (h1 !== null && h1.length < 300) h1 += ` ${v.slice(0, 300 - h1.length)}`;
      if (para !== null && para.length < 1000) para += v.slice(0, 1000 - para.length);
      continue;
    }

    if (t.type === "close") {
      if (t.name === "title") inTitle = false;
      else if (t.name === "script") inLdJson = false;
      else if (t.name === "template" && hidden > 0) hidden--;
      else if (t.name === "svg" && svg > 0) svg--;
      else if (t.name === "h1") endH1();
      else if (t.name === "p") endPara();
      continue;
    }

    const { name, attrs } = t;
    const attr = (key: string): string | null => {
      const v = attrs.get(key);
      return v === undefined ? null : decodeEntities(v).trim();
    };
    if (BLOCK_ELEMENTS.has(name)) endPara();
    if (APP_ROOT_IDS.has(attr("id") ?? "") || name === "app-root") doc.hasAppRoot = true;

    switch (name) {
      case "title":
        // <title> inside inline SVG is an accessibility label, not the page title.
        inTitle = svg === 0;
        break;
      case "svg":
        if (!t.selfClosing) svg++;
        break;
      case "template":
        hidden++;
        break;
      case "script": {
        const type = (attr("type") ?? "").toLowerCase();
        inLdJson = type.startsWith("application/ld+json");
        // Data blocks do not render anything, so they are no sign of a client-side app.
        if (!type.includes("json")) doc.scriptCount++;
        break;
      }
      case "h1":
        endH1();
        if (hidden === 0) h1 = "";
        break;
      case "p":
        if (hidden === 0) para = "";
        break;
      case "a": {
        const href = attr("href");
        if (href && doc.anchors.length < 2000) doc.anchors.push(href);
        break;
      }
      case "meta": {
        const key = (attr("name") ?? attr("property") ?? "").toLowerCase();
        const content = attr("content");
        if (!key || content === null) break;
        if (key === "description") doc.metaDescription ??= content || null;
        else if (key === "robots" || key === "googlebot") doc.metaRobots.push(content.toLowerCase());
        else if (key === "og:type") doc.ogType ??= content;
        else if (key === "og:site_name") doc.siteName ??= content;
        else if (key === "generator" && doc.generators.length < 10) doc.generators.push(content.toLowerCase());
        break;
      }
      case "link": {
        const rel = (attr("rel") ?? "").toLowerCase().split(/\s+/);
        const href = attr("href");
        if (rel.includes("canonical")) doc.canonical ??= href;
        const lang = attr("hreflang");
        if (rel.includes("alternate") && lang !== null && doc.hreflang.length < 200) doc.hreflang.push({ lang, href: href ?? "" });
        break;
      }
    }
  }
  endH1();
  endPara();
  doc.visibleText = collapse(visible.join(" "));
  return doc;
}

/** A client-rendered shell: little text under an app mount point, or next to none beside scripts. */
export function isEmptySpaShell(doc: HtmlDocument): boolean {
  const chars = doc.visibleText.length;
  return (doc.hasAppRoot && chars < 200) || (doc.scriptCount > 0 && chars < 50);
}

// ---- JSON-LD -----------------------------------------------------------------

type JsonObject = Record<string, unknown>;

function isObject(v: unknown): v is JsonObject {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function typesOf(node: JsonObject): string[] {
  const t = node["@type"];
  const list = typeof t === "string" ? [t] : Array.isArray(t) ? t.filter((x): x is string => typeof x === "string") : [];
  return list.map((x) => x.replace(/^(?:https?:\/\/schema\.org\/|schema:)/i, ""));
}

/** Every typed node at any depth, bounded in depth and count. */
export function jsonLdNodes(blocks: JsonLdBlock[]): Array<{ types: string[]; node: JsonObject }> {
  const out: Array<{ types: string[]; node: JsonObject }> = [];
  let visited = 0;
  const walk = (value: unknown, depth: number) => {
    if (depth > 8 || visited > 20_000) return;
    visited++;
    if (Array.isArray(value)) {
      for (const item of value) walk(item, depth + 1);
    } else if (isObject(value)) {
      const types = typesOf(value);
      if (types.length) out.push({ types, node: value });
      for (const key in value) walk(value[key], depth + 1);
    }
  };
  for (const b of blocks) if (b.ok) walk(b.data, 0);
  return out;
}

export function schemaTypes(blocks: JsonLdBlock[]): string[] {
  return [...new Set(jsonLdNodes(blocks).flatMap((n) => n.types))].slice(0, 100);
}

const PRODUCT_TYPES = new Set(["product", "productgroup", "individualproduct", "productmodel"]);

/** Top-level, @graph, mainEntity and variant Product nodes. Nested mentions (reviews, lists) are not the page's product. */
export function findProductNodes(blocks: JsonLdBlock[]): JsonObject[] {
  const out: JsonObject[] = [];
  const walk = (data: unknown, depth: number) => {
    if (depth > 8 || out.length >= 200) return;
    if (Array.isArray(data)) {
      for (const item of data) walk(item, depth + 1);
      return;
    }
    if (!isObject(data)) return;
    walk(data["@graph"], depth + 1);
    walk(data["mainEntity"], depth + 1);
    if (typesOf(data).some((t) => PRODUCT_TYPES.has(t.toLowerCase()))) out.push(data);
    walk(data["hasVariant"], depth + 1);
  };
  for (const b of blocks) if (b.ok) walk(b.data, 0);
  return out;
}

/** One of our own "<...>" blanks, never filled in or filled in with its brackets left on. It is not an answer. */
const BLANK = /^<[^<>]+>$/;
/** What is left of one when only its brackets are taken off: the end of our hint, or both of its addresses. */
const HINT = /, e\.g\. USD?$|, 0 if free$| if you take no returns$|schema\.org\/.*schema\.org\//;

export function hasBlank(v: unknown, depth = 0): boolean {
  if (typeof v === "string") return BLANK.test(v.trim()) || HINT.test(v.trim());
  if (depth > 8 || typeof v !== "object" || v === null) return false;
  return Object.values(v).some((x) => hasBlank(x, depth + 1));
}

/** One answer each for shipping and returns. */
export interface StorePolicies {
  shipping: boolean;
  returns: boolean;
}

/** The fields that answer a shopper: what delivery costs, and whether the goods can go back. */
const ANSWERS: Record<keyof StorePolicies, string[]> = {
  shipping: ["shippingRate", "doesNotShip"],
  returns: ["returnPolicyCategory", "merchantReturnDays", "merchantReturnLink"],
};

/** True when a value holds something to read. A currency on its own isn't an amount. */
function filled(v: unknown, depth = 0): boolean {
  if (typeof v === "string") return v.trim() !== "";
  if (typeof v !== "object" || v === null) return typeof v === "number";
  return depth < 8 && Object.entries(v).some(([key, x]) => !key.startsWith("@") && key !== "currency" && filled(x, depth + 1));
}

const isTrue = (v: unknown): boolean => /(^|\/)true$/i.test(String(v));
const listOf = (v: unknown): unknown[] => (Array.isArray(v) ? v : [v]);

export interface LinkedData {
  /** Every typed node, however deeply it is nested. */
  nodes: JsonObject[];
  /** Follows an {"@id": "..."} pointer to the node it names on the same page. */
  follow(v: unknown): unknown;
  /** A term counts when it answers the shopper's question and none of our blanks is left in it. */
  stated(kind: keyof StorePolicies, term: unknown): boolean;
}

/** One page's structured data. Many pointers can name one large node, so each term is read once. */
export function linkedData(blocks: JsonLdBlock[]): LinkedData {
  const nodes: JsonObject[] = [];
  const walk = (v: unknown, depth: number) => {
    if (depth > 12 || typeof v !== "object" || v === null) return;
    if (isObject(v) && typesOf(v).length) nodes.push(v);
    for (const child of Object.values(v)) walk(child, depth + 1);
  };
  for (const b of blocks) if (b.ok) walk(b.data, 0);

  // Nodes with the same "@id" describe one thing between them, so a short mention can't hide the full one.
  const byId = new Map<unknown, JsonObject>();
  for (const node of nodes) {
    if (!node["@id"]) continue;
    const whole = byId.get(node["@id"]) ?? (Object.create(null) as JsonObject);
    for (const key of Object.keys(node)) if (!(key in whole)) whole[key] = node[key];
    byId.set(node["@id"], whole);
  }
  const isPointer = (v: JsonObject) => Object.keys(v).every((k) => k.startsWith("@"));
  const follow = (v: unknown) => (isObject(v) && isPointer(v) ? (byId.get(v["@id"]) ?? v) : v);

  /** Looks through a term and what it points to. The answer sits near the top, so a huge page can't make this slow. */
  const answers = (kind: keyof StorePolicies, term: unknown): boolean => {
    const seen = new Set<unknown>();
    const queue = [term];
    for (const v of queue) {
      if (seen.size >= 1000) break;
      if (typeof v !== "object" || v === null || seen.has(v)) continue;
      seen.add(v);
      const node = follow(v);
      if (node !== v) queue.push(node);
      else
        for (const [key, x] of Object.entries(v)) {
          if (ANSWERS[kind].includes(key) && (key === "doesNotShip" ? isTrue(x) : filled(x))) return true;
          queue.push(x);
        }
    }
    return false;
  };
  const read = { shipping: new Map<unknown, boolean>(), returns: new Map<unknown, boolean>() };
  const complete = (kind: keyof StorePolicies, term: unknown): boolean => {
    const node = follow(term);
    let known = read[kind].get(node);
    if (known === undefined) read[kind].set(node, (known = !hasBlank(node) && answers(kind, node)));
    return known;
  };
  return { nodes, follow, stated: (kind, term) => (Array.isArray(term) ? term.length > 0 && term.every((t) => complete(kind, t)) : complete(kind, term)) };
}

/** Terms a store states once for everything it sells, on any kind of store. Terms on a product or an offer are read with the product. */
export function findStorePolicies(blocks: JsonLdBlock[]): StorePolicies {
  const { nodes, stated } = linkedData(blocks);
  const sold = new Set([...PRODUCT_TYPES, "offer", "aggregateoffer"]);
  const stores = nodes.filter((node) => !typesOf(node).some((t) => sold.has(t.toLowerCase())));
  return {
    shipping: stores.some((s) => stated("shipping", s["hasShippingService"])),
    returns: stores.some((s) => stated("returns", s["hasMerchantReturnPolicy"])),
  };
}

/** Which terms were pasted with a blank still in them. */
export function findUnfilledTerms(blocks: JsonLdBlock[]): StorePolicies {
  const { nodes } = linkedData(blocks);
  return {
    shipping: nodes.some((n) => hasBlank(n["hasShippingService"]) || hasBlank(n["shippingDetails"])),
    returns: nodes.some((n) => hasBlank(n["hasMerchantReturnPolicy"])),
  };
}

function str(v: unknown): string | null {
  if (typeof v === "string") return BLANK.test(v.trim()) ? null : v.trim() || null;
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
}

function nameOf(v: unknown): string | null {
  const x = Array.isArray(v) ? v[0] : v;
  return isObject(x) ? str(x["name"]) : str(x);
}

/** Every offer on a product. What an AggregateOffer says holds for the offers inside it, but a price of their own replaces its range. */
function offersOf(v: unknown, depth = 0): JsonObject[] {
  return listOf(v).filter(isObject).flatMap((offer) => {
    const inner = depth < 4 ? offersOf(offer["offers"], depth + 1) : [];
    const { price, lowPrice, highPrice, ...rest } = offer;
    return inner.length ? inner.map((o) => ({ ...(priceOf(o) ? rest : offer), ...o })) : [offer];
  });
}

/** The product a variant points back at. Google documents this way of writing variants next to listing them on the product. */
const groupIdOf = (node: JsonObject) => (isObject(node["isVariantOf"]) ? node["isVariantOf"]["@id"] : undefined);

/** What the offer costs now. A shop may list it next to a crossed-out, a recommended and a members' price, which aren't what a shopper pays. */
const priceSpecOf = (offer: JsonObject | null): JsonObject | null => {
  const specs = listOf(offer?.["priceSpecification"]).filter(isObject).filter((s) => !s["validForMemberTier"]);
  const typed = (type: RegExp) => specs.find((s) => type.test(String(s["priceType"] ?? "")));
  return typed(/^$|SalePrice$/i) ?? typed(/RegularPrice$/i) ?? null;
};
/** Pages show a price range from its lowest price. */
const priceOf = (offer: JsonObject | null) => str(offer?.["lowPrice"]) ?? str(offer?.["price"]) ?? str(priceSpecOf(offer)?.["price"]);
/** "64.00", or "10.00 to 20.00" for a range. */
export const priceText = (p: ProductObservation | undefined): string | null => (p?.priceTo ? `${p.price} to ${p.priceTo}` : p?.price ?? null);
/** 64 and "64.00" are the same price, and so are "1,299.00" and "1.299,00". */
const amountOf = (price: string | null) => (price !== null && /^\d[\d.,'’\s]*$/.test(price) ? Number(plainAmount(price)) : NaN).toFixed(2);

/**
 * A product sold in variants keeps its offers on them, so those are read under the product's own name.
 * A page shows one variant at a time: that one is read, or the first when the visible price doesn't tell.
 */
export function evaluateProduct(product: JsonObject, { nodes, follow, stated }: LinkedData = linkedData([]), visible: VisiblePrice[] = []): ProductObservation {
  // What all variants share is on the product they belong to.
  const group = follow(product["isVariantOf"]);
  const data: JsonObject = { ...(isObject(group) ? group : {}), ...product };
  const pointedAt = (v: unknown) => [...new Set(listOf(v).map(follow))].filter(isObject);
  const own = offersOf(pointedAt(data["offers"])).map((offer) => ({ offer, variant: null }));
  const variants = own.length ? [] : [...pointedAt(data["hasVariant"]), ...nodes.filter((n) => data["@id"] && groupIdOf(n) === data["@id"])];
  const sold = own.length ? own : variants.flatMap((variant) => offersOf(pointedAt(variant["offers"])).map((offer) => ({ offer, variant })));
  const shown = new Set(visible.map((v) => v.amount.toFixed(2)));
  const { offer, variant } = sold.find((s) => shown.has(amountOf(priceOf(s.offer)))) ?? sold[0] ?? { offer: null, variant: variants[0] };
  const node: JsonObject = { ...variant, ...data };
  const pick = (...keys: string[]): string | null => {
    for (const source of [node, offer]) {
      for (const key of keys) {
        const v = str(source?.[key]);
        if (v) return v;
      }
    }
    return null;
  };
  const states = (kind: keyof StorePolicies, term: string) =>
    stated(kind, data[term]) || [variants, sold.map((s) => s.offer)].some((all) => all.length > 0 && all.every((x) => stated(kind, x[term])));
  const image = Array.isArray(node["image"]) ? node["image"][0] : node["image"];
  const price = priceOf(offer);
  const priceTo = str(offer?.["highPrice"]);
  return {
    name: str(node["name"]),
    sku: pick("sku"),
    gtin: pick("gtin", "gtin13", "gtin12", "gtin14", "gtin8"),
    mpn: pick("mpn"),
    brand: nameOf(node["brand"]),
    url: pick("url"),
    image: isObject(image) ? str(image["url"]) : str(image),
    description: str(node["description"]),
    price,
    ...(price && priceTo && priceTo !== price ? { priceTo } : {}),
    priceCurrency: str(offer?.["priceCurrency"]) ?? str(priceSpecOf(offer)?.["priceCurrency"]),
    availability: str(offer?.["availability"]),
    hasOffer: offer !== null,
    hasShipping: states("shipping", "shippingDetails"),
    hasReturnPolicy: states("returns", "hasMerchantReturnPolicy"),
  };
}

/**
 * The page's own product: the first one with a name. A review or SEO app often describes the same product again with
 * only part of the facts, sometimes without its name, so what any of them says counts.
 */
export function readProduct(blocks: JsonLdBlock[], visible: VisiblePrice[] = []): ProductObservation | null {
  const nodes = findProductNodes(blocks);
  // A variant is part of its product, not one more product or a second description of it, whichever of the two points at the other.
  const ids = new Set(nodes.map((node) => node["@id"]).filter(Boolean));
  const listed = new Set<unknown>(nodes.flatMap((node) => listOf(node["hasVariant"]).filter(isObject).flatMap((v) => (v["@id"] ? [v, v["@id"]] : [v]))));
  const products = nodes.filter((node) => !listed.has(node) && !listed.has(node["@id"]) && !ids.has(groupIdOf(node)));
  const nameKey = (node: JsonObject) => collapse(decodeEntities(nameOf(node["name"]) ?? "")).toLowerCase();
  const first = products.find(nameKey) ?? products[0] ?? nodes[0];
  if (!first) return null;
  const data = linkedData(blocks);
  const name = nameKey(first);
  const same = (node: JsonObject) => !nameKey(node) || nameKey(node) === name || (first["@id"] && node["@id"] === first["@id"]);
  const again = products.filter((node) => node !== first && same(node));
  // An amount the data gives for any product on the page, a second copy of this one too, can't show that the price we read is wrong.
  for (const node of products.slice(0, 50)) {
    const price = amountOf(evaluateProduct(node, data, visible).price);
    for (const v of visible) if (v.amount.toFixed(2) === price) v.unsure = true;
  }
  const facts = ["name", "sku", "gtin", "brand", "price", "priceCurrency", "availability", "hasOffer", "hasShipping", "hasReturnPolicy"] as const;
  const known = (p: ProductObservation) => facts.filter((fact) => p[fact]).length;
  const [fullest, ...others] = [first, ...again.slice(0, 9)]
    .map((node) => evaluateProduct(node, data, visible))
    .sort((a, b) => known(b) - known(a));
  for (const other of others) {
    // The top of a range belongs to the price it came with.
    const lacks = (key: string) => !fullest![(key === "priceTo" ? "price" : key) as keyof ProductObservation];
    Object.assign(fullest!, Object.fromEntries(Object.entries(other).filter(([key]) => lacks(key))));
  }
  return fullest!;
}

// ---- Visible prices ----------------------------------------------------------

const SYMBOL_CURRENCY: Record<string, string | null> = {
  "US$": "USD",
  "HK$": "HKD",
  "NT$": "TWD",
  "C$": "CAD",
  "A$": "AUD",
  "S$": "SGD",
  $: null,
  "€": "EUR",
  "£": "GBP",
  "¥": null,
  "￥": null,
  "₩": "KRW",
};
const CODES = "USD|HKD|TWD|NTD|EUR|GBP|JPY|CNY|RMB|KRW|SGD|AUD|CAD|MYR";
// 1,299.00 and 1.299,00 and 1 299,00 and 1'299.00 and 19,99
const AMOUNT = "(\\d{1,3}(?: \\d{3})+[.,]\\d{2}|[1-9]\\d{0,2}(?:[.,'’]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)(?!\\d)";
// In front of its currency, 1 299 is one amount as well. Bounded digits: this one is tried at every number, so unbounded runs go quadratic.
const AMOUNT_BEFORE = "(?<!\\d)([1-9]\\d{0,2}(?: \\d{3}){1,6}(?:[.,]\\d{1,2})?|[1-9]\\d{0,2}(?:[.,'’]\\d{3}){1,6}(?:[.,]\\d{1,2})?|\\d{1,15}(?:[.,]\\d{1,2})?)";
/** One or two digits after the last separator are cents. Every other separator only groups thousands. */
const readAmount = (text: string) => {
  const [, whole, cents] = /^(.*?)(?:[.,](\d{1,2}))?$/s.exec(text)!;
  return Number(`${whole!.replace(/\D/g, "")}.${cents ?? 0}`);
};
/** An amount written in data or a feed, as digits with a dot. Those formats ask for the dot, so there "1.299" isn't 1299. */
export const plainAmount = (text: string): string => (/^[\d,]+\.\d+$/.test(text) ? text.replace(/,/g, "") : String(readAmount(text)));

/** Shops also write these for their currency. Programs know the ISO 4217 code. */
const NOT_ISO: Record<string, string> = { NTD: "TWD", RMB: "CNY", YEN: "JPY" };
export const isoCode = (code: string): string => NOT_ISO[code.toUpperCase()] ?? code.toUpperCase();

/**
 * A space may group thousands or part two numbers: "€ 1 299" and "42 299 EUR" can each be read two ways. So can small
 * raised cents, which arrive here as "$19 99", "$19 . 99" or "19 €99". Digits that still touch the amount, as in
 * "1,29,900", belong to a way of writing we don't read.
 */
const mayGoOn = (amount: string, before: string, after: string) =>
  amount.includes(" ") ||
  /^['’.,]\d/.test(after) ||
  (/^\d{1,3}$/.test(amount) && /^ \d{3}(?!\d)/.test(after)) ||
  (!/[.,]\d\d?$/.test(amount) && /^ ?[.,]? ?\d\d(?!\d)/.test(after)) ||
  (/^\d\d$/.test(amount) && /\d ?$/.test(before));
const mayStartEarlier = (amount: string, before: string) =>
  amount.includes(" ") || /\d['’.,]$/.test(before) || (/^\d\d$/.test(amount) && /\d ?[.,]? $/.test(before));
interface PricePattern {
  re: RegExp;
  cur: (m: RegExpExecArray) => string | null;
  amt: (m: RegExpExecArray) => string;
  /** Whether the amount can be read another way, given the text right before and after the price. */
  unsure: (amount: string, before: string, after: string) => boolean;
}
const PRICE_RES: PricePattern[] = [
  {
    re: new RegExp(`(US\\$|HK\\$|NT\\$|C\\$|A\\$|S\\$|\\$|€|£|¥|￥|₩)\\s?${AMOUNT}`, "g"),
    cur: (m) => SYMBOL_CURRENCY[m[1]!] ?? null,
    amt: (m) => m[2]!,
    unsure: mayGoOn,
  },
  { re: new RegExp(`\\b(${CODES})\\s?${AMOUNT}`, "g"), cur: (m) => isoCode(m[1]!), amt: (m) => m[2]!, unsure: mayGoOn },
  { re: new RegExp(`${AMOUNT_BEFORE}\\s?(${CODES})\\b`, "g"), cur: (m) => isoCode(m[2]!), amt: (m) => m[1]!, unsure: mayStartEarlier },
  // 19,99 € and 1 299 €. A sign that touches the next number belongs to that one. In "19,99 € 24,99 €" the first pattern
  // pairs the signs wrongly, and "free from 50 €" reads like a price in languages we don't filter, so these only ever help.
  { re: new RegExp(`${AMOUNT_BEFORE}\\s?(€|\\$)(?!\\d)`, "g"), cur: (m) => SYMBOL_CURRENCY[m[2]!] ?? null, amt: (m) => m[1]!, unsure: () => true },
];

const PRODUCT_PRICE_BEFORE_RE =
  /(?:(?:售價|特價|價格|原價|定價|優惠價|會員價|促銷價|網路價|活動價|單價|現價)|\b(?:(?:sale|regular|list|our|your|unit|retail)\s+)?price|\b(?:was|msrp|rrp))\s*[:：]?\s*$/i;

const PROMO_BEFORE_RES = [
  /(?:(?:消費|購物|購|訂購|全館|全店|訂單)?滿(?:額)?(?:\s*(?:NT|HK|US)?\$?\d[\d,.]{0,12}(?:元)?\s*(?:折|減|現折|立減|省))?|現折|折扣|折抵|再折|立折|立減|直減|現減|減|省下?|慳|加購價?|加價購)\s*$/,
  /\d+\s*(?:盒|件|入|包|瓶|罐|支|個|組|袋|份|條|顆|粒|片|雙|對|本|張)\s*[/／]\s*$/,
  /(?:任選|買|滿)\s*\d+\s*(?:盒|件|入|包|瓶|罐|支|個|組|袋)\s*$/,
  /\b(?:free\s+(?:shipping|delivery)\s+(?:over|above|from|starting\s+at|on\s+orders?(?:\s+(?:over|above|of|from))?)|(?:shipping|delivery|orders?|purchases?|spend|cart|subtotal|total)\s+(?:over|above)|spend(?:\s+at\s+least)?|minimum(?:\s+order)?(?:\s+of)?|min\.?\s+order(?:\s+of)?|save(?:\s+up\s+to)?|discount(?:\s+of)?|up\s+to)\s*$/i,
];

const PROMO_AFTER_RES = [
  /^(?:\+|\s*(?:以上|起))\s*(?:免運|包郵|免郵)/,
  /^\s*off(?=$|[.,!;:)）\]·|—–]|\s+(?:[-—–·|]|(?:your|first|next|any|all|orders?|purchases?|items?|cart|checkout|shipping|delivery|sitewide|storewide|everything|today|now|when|on|with|code|coupon|voucher|promo|above|over)\b|\$|€|£|¥|￥|₩))/i,
  /^(?:\+|\s+(?:or\s+more|and\s+up|minimum|min\.?))(?:\s+(?:for|gets?|unlocks?))?\s+(?:free\s+(?:shipping|delivery)|ships?\s+free)\b/i,
];

const CLAUSE_START_BEFORE_RE = /(?:^|[·|•—–\-.,;:!?(\[]\s*)$/;
const PROMO_APPLIED_LOWER_RE = /^\s*(?:coupon|voucher|discount|cash\s*back)\s+(?:applied|credited|deducted|redeemed|earned)\b/;
const PROMO_APPLIED_ANY_RE = /^\s*(?:coupon|voucher|discount|cash\s*back)\s+(?:applied|credited|deducted|redeemed|earned)\b/i;
const THRESHOLD_PLUS_BEFORE_RE = /\b(?:free\s+(?:shipping|delivery)|orders?|spend)\s*$/i;
const PROMO_PAIR_BEFORE_RE = /(?:^|[\s·|•—–.,;:!?(\[])(?:get|earn|claim|apply|use|receive|redeem|extra|bonus|instant|with(?:\s+a)?)\s*$/i;
const PROMO_PLUS_BEFORE_RE = /(?:(?:^|[\s·|•—–\-.,;:!?(\[])(?:plus|PLUS)|(?:^|[·|•—–\-.,;:!?(\[]\s*)Plus)\s*$/;
const PROMO_PAIR_AFTER_RE = /^\s*(?:discount|cash\s*back|voucher|coupon)\b/i;
/** "Discount $5" is a discount, "Price after discount $19.99" is a price. */
const DISCOUNT_OR_PRICE_BEFORE_RE = /(?:\bdiscount|折扣)\s*$/i;
const TRAILING_CURRENCY_SYMBOL_RE = /(?:US\$|HK\$|NT\$|C\$|A\$|S\$|\$|€|£|¥|￥|₩)\s*$/;
const LEADING_CURRENCY_CODE_RE = new RegExp(`^\\s*(?:${CODES})\\b`);

/** The text a page's prices were read from, where it surely talks about a discount or free shipping, and whether it holds too many prices to read them all. */
const readFrom = new WeakMap<readonly VisiblePrice[], { text: string; promos: Array<[start: number, end: number]>; truncated: boolean }>();

function isNonProductPriceContext(text: string, start: number, end: number): boolean {
  const before = text.slice(Math.max(0, start - 44), start).replace(TRAILING_CURRENCY_SYMBOL_RE, "");
  if (PROMO_BEFORE_RES.some((re) => re.test(before))) return true;
  if (PRODUCT_PRICE_BEFORE_RE.test(before)) return false;
  const after = text.slice(end, Math.min(text.length, end + 36)).replace(LEADING_CURRENCY_CODE_RE, "");
  return (
    PROMO_AFTER_RES.some((re) => re.test(after)) ||
    PROMO_APPLIED_LOWER_RE.test(after) ||
    (CLAUSE_START_BEFORE_RE.test(before) && PROMO_APPLIED_ANY_RE.test(after)) ||
    (after.startsWith("+") && THRESHOLD_PLUS_BEFORE_RE.test(before)) ||
    ((PROMO_PAIR_BEFORE_RE.test(before) || PROMO_PLUS_BEFORE_RE.test(before)) && PROMO_PAIR_AFTER_RE.test(after))
  );
}

export function extractVisiblePrices(text: string, max = 40): VisiblePrice[] {
  const cap = Math.max(0, max);
  const maxScan = cap * 10;
  const seen = new Map<string, VisiblePrice>();
  const promos: Array<[number, number]> = [];
  let truncated = false;
  for (const { re, cur, amt, unsure } of PRICE_RES) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    let scanned = 0;
    while ((m = re.exec(text)) !== null) {
      if (scanned >= maxScan) {
        truncated = true;
        break;
      }
      scanned++;
      const amount = readAmount(amt(m));
      if (!Number.isFinite(amount) || amount <= 0) continue;
      const end = m.index + m[0].length;
      if (isNonProductPriceContext(text, m.index, end)) {
        if (!DISCOUNT_OR_PRICE_BEFORE_RE.test(text.slice(Math.max(0, m.index - 12), m.index))) promos.push([m.index, end]);
        continue;
      }
      const currency = cur(m);
      const key = `${amount.toFixed(2)}|${currency ?? ""}`;
      const doubt = unsure(amt(m), text.slice(Math.max(0, m.index - 4), m.index), text.slice(end, end + 6));
      const before = seen.get(key);
      if (before) {
        if (!doubt) delete before.unsure;
      } else {
        if (seen.size >= cap) {
          truncated = true;
          break;
        }
        seen.set(key, { raw: m[0].trim(), amount, currency, ...(doubt ? { unsure: true } : {}) });
      }
    }
  }
  const result = [...seen.values()];
  readFrom.set(result, { text, promos, truncated });
  return result;
}

/**
 * Whether the price's own digits are in the text: "199 kr", "49,- €" and "₹1,29,900" show the right price in ways of
 * writing we don't read. Digits of a longer number, of a percentage or of a discount aren't the price.
 */
function isWritten(price: string, visible: readonly VisiblePrice[]): boolean {
  const { text, promos } = readFrom.get(visible)!;
  const [whole = "", cents = ""] = price.split(".");
  const grouped = whole.replace(/\d(?=\d{3})/g, "$&[.,'’ ]{0,3}");
  const rest = cents.replace(/0+$/, "");
  const written = new RegExp(`(?<!\\d[.,'’]?)${grouped}${rest ? `\\D{1,4}${rest}0*` : "(?:\\D{1,4}0+)?"}(?![.,'’]?\\d|\\s?%)`, "g");
  for (const { index } of text.matchAll(written)) if (!promos.some(([start, end]) => index >= start && index < end)) return true;
  return false;
}

/**
 * aligned: the only amount the page shows is the JSON-LD price, or the two ends of its price range.
 * mismatch: that price isn't on the page in any way of writing, no amount lies inside its range, and none of the
 * amounts can be read another way. One that can is enough for unknown, and every "19,99 €" is one: a shop must never
 * hear that its right price is wrong.
 * unknown: no data, a price of 0, truncated scan, amounts without the text they were read from, or several visible
 * amounts so we cannot tell which is the product.
 */
export function comparePrice(jsonldPrice: string | null, visible: VisiblePrice[], jsonldPriceTo?: string): PriceAlignment {
  const [low, high] = [amountOf(jsonldPrice), amountOf(jsonldPriceTo ?? null)];
  const price = Number(low);
  if (!Number.isFinite(price) || price <= 0 || visible.length === 0 || readFrom.get(visible)?.truncated !== false) return "unknown";
  const amounts = visible.map((v) => v.amount.toFixed(2));
  if (amounts.includes(low)) return amounts.every((amount) => amount === low || amount === high) ? "aligned" : "unknown";
  // A dinar has three decimals, which `low` rounds off. Next to "€ 1.299" the same digits are a wrong price: that one is 1299.
  const exact = plainAmount(jsonldPrice!).slice(0, 24);
  const roundedOff = Number(exact) !== price && !amounts.includes(amountOf(exact.replace(".", "")));
  const mayBeRight =
    visible.some((v) => v.unsure || (v.amount > price && v.amount <= Number(high))) || isWritten(low, visible) || (roundedOff && isWritten(exact, visible));
  return mayBeRight ? "unknown" : "mismatch";
}

// ---- Platform and links ------------------------------------------------------

const PLATFORM_SIGNATURES: Array<{ platform: Platform; html: RegExp[]; generator?: string; headers: Array<[string, RegExp | null]> }> = [
  {
    platform: "Shopify",
    html: [/cdn\.shopify\.com/i, /\bShopify\.theme\b/, /myshopify\.com/i, /shopify-section/i],
    headers: [["x-shopify-stage", null], ["x-shopid", null], ["powered-by", /shopify/i], ["x-shardid", null]],
  },
  {
    platform: "SHOPLINE",
    html: [/shoplineapp\.com/i, /shoplinestatic/i, /shoplineimg/i, /shopline\.(?:com|io|hk|tw)/i, /window\.SHOPLINE\b/i],
    headers: [["x-shopline-request-id", null]],
  },
  { platform: "CYBERBIZ", html: [/cyberbiz\.(?:co|io)/i, /cdn\.cyberbiz/i], headers: [] },
  { platform: "91APP", html: [/91app\.(?:com|io)/i, /\bnineyi\b/i], headers: [] },
  { platform: "BigCommerce", html: [/cdn\d{0,4}\.bigcommerce\.com/i, /stencil-utils/i, /bigcommerce\.com/i], headers: [["x-bc-storefront", null]] },
  { platform: "WooCommerce", html: [/wp-content\/plugins\/woocommerce/i, /\bwoocommerce\b/i], generator: "woocommerce", headers: [] },
  { platform: "Wix", html: [/static\.wixstatic\.com/i, /wix-code/i], generator: "wix.com", headers: [["x-wix-request-id", null]] },
  {
    platform: "Squarespace",
    html: [/static1\.squarespace\.com/i, /squarespace-cdn\.com/i],
    generator: "squarespace",
    headers: [["x-servedby", /squarespace/i]],
  },
];

export function detectPlatform(html: string, headers?: Headers | null, generators: string[] = []): Platform {
  for (const sig of PLATFORM_SIGNATURES) {
    for (const [name, re] of sig.headers) {
      const v = headers?.get(name);
      if (v != null && (!re || re.test(v))) return sig.platform;
    }
  }
  const sample = (html ?? "").slice(0, 200_000);
  for (const sig of PLATFORM_SIGNATURES) {
    if (sig.html.some((re) => re.test(sample))) return sig.platform;
    if (sig.generator && generators.some((g) => g.includes(sig.generator!))) return sig.platform;
  }
  return "Custom";
}

const PRODUCT_PATH_RE = /\/(?:products?|product-page|shop\/p|item|items|goods|SalePage\/Index)\/[^/?#\s]+/i;

export function isProductPath(pathname: string): boolean {
  return PRODUCT_PATH_RE.test(pathname);
}

/** Same-origin product-looking links, in document order, without query strings. */
export function productLinks(anchors: string[], baseUrl: string, limit = 20): string[] {
  const out = new Set<string>();
  const base = new URL(baseUrl);
  for (const href of anchors) {
    if (out.size >= limit) break;
    try {
      const u = new URL(href, base);
      if (u.origin === base.origin && isProductPath(u.pathname)) out.add(`${u.origin}${u.pathname}`);
    } catch {
      continue;
    }
  }
  return [...out];
}

// ---- Sitemaps ------------------------------------------------------------------

export function parseSitemap(xml: string): { isSitemap: boolean; isIndex: boolean; locs: string[] } {
  let isSitemap = false;
  let isIndex = false;
  let loc: string | null = null;
  const locs: string[] = [];
  for (const t of tokenize((xml ?? "").slice(0, MAX_HTML_CHARS), { xml: true })) {
    if (t.type === "open") {
      if (t.name === "urlset") isSitemap = true;
      if (t.name === "sitemapindex") isSitemap = isIndex = true;
      if (t.name === "loc") loc = "";
    } else if (t.type === "text") {
      if (loc !== null && loc.length < 2048) loc += t.literal ? t.text : decodeEntities(t.text);
    } else if (t.name === "loc" && loc !== null) {
      const v = loc.trim();
      if (v && locs.length < 50_000) locs.push(v);
      loc = null;
    }
  }
  return { isSitemap, isIndex, locs };
}
