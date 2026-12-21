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

function str(v: unknown): string | null {
  if (typeof v === "string") return v.trim() || null;
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
}

function nameOf(v: unknown): string | null {
  const x = Array.isArray(v) ? v[0] : v;
  return isObject(x) ? str(x["name"]) : str(x);
}

function firstOffer(offers: unknown, depth = 0): JsonObject | null {
  if (Array.isArray(offers)) return offers.find(isObject) ?? null;
  if (!isObject(offers)) return null;
  const aggregate = typesOf(offers).some((t) => t.toLowerCase() === "aggregateoffer");
  if (aggregate && depth < 4 && offers["price"] == null && offers["lowPrice"] == null) {
    return firstOffer(offers["offers"], depth + 1) ?? offers;
  }
  return offers;
}

export function evaluateProduct(node: JsonObject): ProductObservation {
  // A ProductGroup usually carries its offers on the first variant.
  const variants = node["hasVariant"];
  const variant = (Array.isArray(variants) ? variants.find(isObject) : isObject(variants) ? variants : undefined) ?? {};
  const offer = firstOffer(node["offers"] ?? variant["offers"]);
  const spec = offer && isObject(offer["priceSpecification"]) ? offer["priceSpecification"] : null;
  const pick = (...keys: string[]): string | null => {
    for (const source of [node, offer, variant]) {
      for (const key of keys) {
        const v = str(source?.[key]);
        if (v) return v;
      }
    }
    return null;
  };
  const image = Array.isArray(node["image"]) ? node["image"][0] : node["image"];
  return {
    name: str(node["name"]),
    sku: pick("sku"),
    gtin: pick("gtin", "gtin13", "gtin12", "gtin14", "gtin8"),
    mpn: pick("mpn"),
    brand: nameOf(node["brand"]) ?? nameOf(variant["brand"]),
    url: str(node["url"]) ?? str(offer?.["url"]),
    image: isObject(image) ? str(image["url"]) : str(image),
    description: str(node["description"]),
    price: str(offer?.["price"]) ?? str(offer?.["lowPrice"]) ?? str(spec?.["price"]),
    priceCurrency: str(offer?.["priceCurrency"]) ?? str(spec?.["priceCurrency"]),
    availability: str(offer?.["availability"]),
    hasOffer: offer !== null,
    hasShipping: offer?.["shippingDetails"] != null || node["shippingDetails"] != null,
    hasReturnPolicy: offer?.["hasMerchantReturnPolicy"] != null || node["hasMerchantReturnPolicy"] != null,
  };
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
const AMOUNT = "(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)";
// Bounded digits: this pattern can start at every digit, so unbounded runs would go quadratic.
const AMOUNT_BOUNDED = "(\\d{1,3}(?:,\\d{3}){1,6}(?:\\.\\d{1,2})?|\\d{1,15}(?:\\.\\d{1,2})?)";

function normCode(code: string): string {
  return code === "NTD" ? "TWD" : code === "RMB" ? "CNY" : code;
}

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
const TRAILING_CURRENCY_SYMBOL_RE = /(?:US\$|HK\$|NT\$|C\$|A\$|S\$|\$|€|£|¥|￥|₩)\s*$/;
const LEADING_CURRENCY_CODE_RE = new RegExp(`^\\s*(?:${CODES})\\b`);

const truncatedVisiblePrices = new WeakSet<readonly VisiblePrice[]>();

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
  const patterns: Array<{ re: RegExp; cur: (m: RegExpExecArray) => string | null; amt: number }> = [
    { re: new RegExp(`(US\\$|HK\\$|NT\\$|C\\$|A\\$|S\\$|\\$|€|£|¥|￥|₩)\\s?${AMOUNT}`, "g"), cur: (m) => SYMBOL_CURRENCY[m[1]!] ?? null, amt: 2 },
    { re: new RegExp(`\\b(${CODES})\\s?${AMOUNT}`, "g"), cur: (m) => normCode(m[1]!), amt: 2 },
    { re: new RegExp(`${AMOUNT_BOUNDED}\\s?(${CODES})\\b`, "g"), cur: (m) => normCode(m[2]!), amt: 1 },
  ];
  const cap = Math.max(0, max);
  const maxScan = cap * 10;
  const seen = new Map<string, VisiblePrice>();
  let truncated = false;
  for (const { re, cur, amt } of patterns) {
    let m: RegExpExecArray | null;
    let scanned = 0;
    while ((m = re.exec(text)) !== null) {
      if (scanned >= maxScan) {
        truncated = true;
        break;
      }
      scanned++;
      const amount = Number(m[amt]!.replace(/,/g, ""));
      if (!Number.isFinite(amount) || amount <= 0) continue;
      if (isNonProductPriceContext(text, m.index, m.index + m[0].length)) continue;
      const currency = cur(m);
      const key = `${amount.toFixed(2)}|${currency ?? ""}`;
      if (!seen.has(key)) {
        if (seen.size >= cap) {
          truncated = true;
          break;
        }
        seen.set(key, { raw: m[0].trim(), amount, currency });
      }
    }
  }
  const result = [...seen.values()];
  if (truncated) truncatedVisiblePrices.add(result);
  return result;
}

/**
 * aligned: the only visible amount equals the JSON-LD price.
 * mismatch: no visible amount equals it.
 * unknown: no data, truncated scan, or several visible amounts so we cannot tell which is the product.
 */
export function comparePrice(jsonldPrice: string | null, visible: VisiblePrice[], truncated?: boolean): PriceAlignment {
  const target = jsonldPrice == null ? NaN : Number(jsonldPrice.replace(/,/g, ""));
  const isTruncated = truncated ?? truncatedVisiblePrices.has(visible);
  if (!Number.isFinite(target) || visible.length === 0 || isTruncated) return "unknown";
  const amounts = new Set(visible.map((v) => v.amount.toFixed(2)));
  if (!amounts.has(target.toFixed(2))) return "mismatch";
  return amounts.size === 1 ? "aligned" : "unknown";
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
