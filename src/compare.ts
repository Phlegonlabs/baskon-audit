// Honest cross-source offer comparison (page, structured data, feed). Two values
// are only compared when identity and price context match; otherwise the source
// is excluded with the reason. Ported from the Baskon offer inspector.

export type OfferSource = "page" | "schema" | "feed";

export interface OfferInput {
  store?: string | null;
  sku?: string | null;
  market?: string | null;
  priceType?: string | null;
  period?: string | null;
  tax?: string | null;
  price?: string | null;
  currency?: string | null;
  stock?: string | null;
}

export type FieldStatus = "match" | "conflict" | "gap" | "unknown";

export interface OfferComparison {
  price: { status: FieldStatus; sources: OfferSource[] };
  currency: { status: FieldStatus; sources: OfferSource[] };
  stock: { status: FieldStatus; sources: OfferSource[] };
  excluded: Array<{ source: OfferSource; reason: string }>;
}

const SOURCES: readonly OfferSource[] = ["page", "schema", "feed"];
const PRICE_CONTEXT = ["market", "priceType", "period", "tax", "currency"] as const;
const FIELDS = ["store", "sku", "market", "priceType", "period", "tax", "price", "currency", "stock"] as const;
type FieldName = (typeof FIELDS)[number];

const DISALLOWED_CURRENCIES = new Set(["XXX", "XTS"]);
const ISO_CURRENCIES: Set<string> | null =
  typeof Intl !== "undefined" && typeof Intl.supportedValuesOf === "function" ? new Set(Intl.supportedValuesOf("currency")) : null;

interface Field {
  state: "valid" | "missing" | "invalid";
  value: string;
}

const INVALID: Field = { state: "invalid", value: "" };
const valid = (value: string): Field => ({ state: "valid", value });

/** Accepts a hostname or a bare http(s) origin; anything with a path, query or credentials is invalid. */
function normalizeStore(value: string): Field {
  const hasScheme = value.includes("://");
  if (hasScheme ? !/^https?:\/\/[^/\s?#\\@*]+\/?$/i.test(value) : /[\s/?#@\\*]/.test(value)) return INVALID;
  try {
    const url = new URL(hasScheme ? value : `http://${value}`);
    const host = url.hostname;
    const named = host === "localhost" || host.startsWith("[") || (host.includes(".") && !host.startsWith(".") && !host.endsWith(".") && !host.includes(".."));
    if (!named || url.username || url.password || url.pathname !== "/") return INVALID;
    if (hasScheme) return valid(url.origin);
    const port = /:(\d+)$/.exec(value)?.[1];
    return valid(port ? `${host}:${Number(port)}` : host);
  } catch {
    return INVALID;
  }
}

function normalize(name: FieldName, raw: unknown): Field {
  if (raw === null || raw === undefined) return { state: "missing", value: "" };
  if (typeof raw !== "string") return INVALID;
  const v = raw.trim();
  if (!v) return { state: "missing", value: "" };
  const lower = v.toLowerCase();
  switch (name) {
    case "store":
      return normalizeStore(v);
    case "sku":
      return valid(v);
    case "market":
      return /^[a-z]{2}$/i.test(v) ? valid(v.toUpperCase()) : INVALID;
    case "priceType":
      return lower === "regular" || lower === "sale" ? valid(lower) : INVALID;
    case "period":
      return valid(lower === "always" ? "always" : v);
    case "tax":
      return lower === "included" || lower === "excluded" ? valid(lower) : INVALID;
    case "stock":
      return lower === "in_stock" || lower === "out_of_stock" || lower === "preorder" ? valid(lower) : INVALID;
    case "currency": {
      const code = v.toUpperCase();
      const ok = /^[A-Z]{3}$/.test(code) && !DISALLOWED_CURRENCIES.has(code) && (!ISO_CURRENCIES || ISO_CURRENCIES.has(code));
      return ok ? valid(code) : INVALID;
    }
    case "price": {
      if (v.length > 64 || !/^\d+(?:\.\d+)?$/.test(v)) return INVALID;
      const [int = "", frac = ""] = v.split(".");
      const trimmed = frac.replace(/0+$/, "");
      const whole = int.replace(/^0+(?=\d)/, "");
      return valid(trimmed ? `${whole}.${trimmed}` : whole);
    }
  }
}

type Parsed = { source: OfferSource; fields: Record<FieldName, Field> };

function evaluateField(records: Parsed[], name: FieldName): { status: FieldStatus; sources: OfferSource[] } {
  const known = records.filter((r) => r.fields[name].state === "valid");
  if (known.length >= 2) {
    const match = known.every((r) => r.fields[name].value === known[0]!.fields[name].value);
    return { status: match ? "match" : "conflict", sources: known.map((r) => r.source) };
  }
  const missing = records.some((r) => r.fields[name].state === "missing");
  return { status: missing ? "gap" : "unknown", sources: records.map((r) => r.source) };
}

export function compareOffers(input: Partial<Record<OfferSource, OfferInput | null>> = {}): OfferComparison {
  const excluded = new Map<OfferSource, string>();
  const identified: Parsed[] = [];

  for (const source of SOURCES) {
    const raw: unknown = input !== null && typeof input === "object" && Object.prototype.hasOwnProperty.call(input, source) ? input[source] : undefined;
    if (raw === null || raw === undefined) continue;
    if (typeof raw !== "object" || Array.isArray(raw)) {
      excluded.set(source, "identity");
      continue;
    }
    const record = raw as Record<string, unknown>;
    const fields = Object.fromEntries(
      FIELDS.map((f) => [f, normalize(f, Object.prototype.hasOwnProperty.call(record, f) ? record[f] : undefined)]),
    ) as Record<FieldName, Field>;
    if (fields.store.state !== "valid" || fields.sku.state !== "valid") excluded.set(source, "identity");
    else identified.push({ source, fields });
  }

  const anchor = identified[0];
  const sameIdentity = identified.filter((r) => {
    const reason = (["store", "sku"] as const).find((f) => r.fields[f].value !== anchor!.fields[f].value);
    if (reason) excluded.set(r.source, reason);
    return !reason;
  });

  const withContext = sameIdentity.filter((r) => {
    const reason = PRICE_CONTEXT.find((f) => r.fields[f].state !== "valid");
    if (reason) excluded.set(r.source, reason);
    return !reason;
  });
  const priceAnchor = withContext[0];
  const comparable = withContext.filter((r) => {
    const reason = PRICE_CONTEXT.find((f) => r.fields[f].value !== priceAnchor!.fields[f].value);
    if (reason) excluded.set(r.source, reason);
    return !reason;
  });

  return {
    price: evaluateField(comparable, "price"),
    currency: evaluateField(sameIdentity, "currency"),
    stock: evaluateField(sameIdentity, "stock"),
    excluded: SOURCES.filter((s) => excluded.has(s)).map((source) => ({ source, reason: excluded.get(source)! })),
  };
}
