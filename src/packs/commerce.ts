// Ecommerce product data pack: JSON-LD on product pages, or rows of a feed.

import { type FeedRow, splitPrice } from "../parsers/feed.ts";
import { comparePrice, evaluateProduct, extractVisiblePrices, findProductNodes, type ProductObservation } from "../parsers/html.ts";
import type { AuditFinding, FindingStatus } from "../types.ts";
import { type AuditContext, finding, pageLabel, type PageData, unavailable } from "./context.ts";

const DEPENDENT = [
  ["commerce.offer_fields", "offers"],
  ["commerce.identifiers", "gtin, mpn, brand"],
  ["commerce.price_alignment", "offers.price"],
  ["commerce.shipping_details", "offers.shippingDetails"],
  ["commerce.return_policy", "offers.hasMerchantReturnPolicy"],
] as const;

interface Sample {
  page: PageData;
  product: ProductObservation | null;
}

function productSamples(ctx: AuditContext): Sample[] {
  return ctx.pages
    .filter((p) => p.productExpected)
    .map((page) => {
      const node = findProductNodes(page.doc.jsonLd)[0];
      return { page, product: node ? evaluateProduct(node) : null };
    });
}

/** Why there is no product page to judge. */
function noProductPage(ctx: AuditContext, id: string, field: string): AuditFinding {
  const stopped = ctx.productFetches.find((r) => r.state === "blocked" || r.state === "unreachable");
  if (stopped) {
    return finding(ctx, id, stopped.state as "blocked" | "unreachable", {
      field,
      url: stopped.url,
      httpStatus: stopped.httpStatus,
      observed: stopped.reason ?? `HTTP ${stopped.httpStatus}`,
    });
  }
  if (!ctx.pages.length) {
    return unavailable(ctx, id, "entry", field) ?? finding(ctx, id, "unknown", { field, observed: "No readable HTML page" });
  }
  const missing = ctx.productFetches.find((r) => r.state === "missing");
  if (missing) {
    return finding(ctx, id, "unknown", { field, url: missing.url, httpStatus: missing.httpStatus, observed: `Product page answered HTTP ${missing.httpStatus}` });
  }
  return ctx.mode === "url"
    ? finding(ctx, id, "unknown", { field, observed: "No product page found to sample; pass --path /products/<handle>" })
    : finding(ctx, id, "not_applicable", { field, observed: "Input does not look like a product page" });
}

function check(ctx: AuditContext, id: string, field: string, samples: Sample[], problemOf: (p: ProductObservation) => string | null): AuditFinding {
  const rows = samples.filter((s) => s.product).map((s) => ({ ...s, problem: problemOf(s.product!) }));
  const bad = rows.filter((r) => r.problem);
  const first = bad[0] ?? rows[0]!;
  return finding(ctx, id, bad.length ? "gap" : "pass", {
    field,
    url: first.page.url,
    httpStatus: first.page.httpStatus,
    observed: bad.length ? `${bad.length} of ${rows.length} product(s): ${first.problem}` : `Present on ${rows.length} product(s)`,
    samples: rows.map((r) => `${pageLabel(r.page)}: ${r.problem ?? "ok"}`),
  });
}

function offerProblem(p: ProductObservation): string | null {
  const missing = [
    !p.price && "price",
    !/^[A-Z]{3}$/.test(p.priceCurrency ?? "") && "ISO priceCurrency",
    !p.availability && "availability",
  ].filter(Boolean);
  return missing.length ? `missing ${missing.join(", ")}` : null;
}

function identifierProblem(p: { gtin: string | null; mpn: string | null; brand: string | null }): string | null {
  const missing = [!p.gtin && !p.mpn && "GTIN or MPN", !p.brand && "brand"].filter(Boolean);
  return missing.length ? `missing ${missing.join(", ")}` : null;
}

function priceAlignment(ctx: AuditContext, samples: Sample[]): AuditFinding {
  const id = "commerce.price_alignment";
  const field = "offers.price vs visible price";
  const rows = samples
    .filter((s) => s.product)
    .map((s) => {
      const visible = extractVisiblePrices(s.page.doc.visibleText);
      return { ...s, visible, alignment: comparePrice(s.product!.price, visible) };
    });
  const row = rows.find((r) => r.alignment === "mismatch") ?? rows.find((r) => r.alignment === "unknown") ?? rows[0]!;
  const status: FindingStatus = row.alignment === "aligned" ? "pass" : row.alignment === "mismatch" ? "gap" : "unknown";
  return finding(ctx, id, status, {
    field,
    url: row.page.url,
    observed: `JSON-LD price ${row.product!.price ?? "(none)"}; visible: ${row.visible.slice(0, 6).map((v) => v.raw).join(", ") || "(none)"}`,
  });
}

// ---- Feed ----------------------------------------------------------------------

const rowLabel = (r: FeedRow, i: number) => r.id ?? r.title ?? `row ${i + 1}`;

function rowCheck(ctx: AuditContext, id: string, field: string, problemOf: (r: FeedRow) => string | null): AuditFinding {
  const rows = ctx.feed!.rows;
  if (!rows.length) return finding(ctx, id, "unknown", { field, observed: "No items parsed from the feed" });
  const bad = rows.flatMap((r, i) => {
    const problem = problemOf(r);
    return problem ? [`${rowLabel(r, i)}: ${problem}`] : [];
  });
  return finding(ctx, id, bad.length ? "gap" : "pass", {
    field,
    observed: bad.length ? `${bad.length} of ${rows.length} row(s) have problems; first: ${bad[0]}` : `${rows.length} row(s) complete`,
    samples: bad,
  });
}

const availabilityKey = (v: string | null) => (v ?? "").toLowerCase().replace(/^https?:\/\/schema\.org\//, "").replace(/[^a-z]/g, "");

/** Differences between two statements about the same item; only fields both sides state. */
function differences(
  a: { price: string | null; currency: string | null; availability: string | null },
  b: { price: string | null; currency: string | null; availability: string | null },
): string[] {
  const out: string[] = [];
  if (a.currency && b.currency && a.currency.toUpperCase() !== b.currency.toUpperCase()) out.push(`currency ${a.currency} vs ${b.currency}`);
  else if (a.price && b.price && Number(a.price) !== Number(b.price)) out.push(`price ${a.price} vs ${b.price} (confirm same market and tax basis)`);
  if (a.availability && b.availability && availabilityKey(a.availability) !== availabilityKey(b.availability)) {
    out.push(`availability ${a.availability} vs ${b.availability}`);
  }
  return out;
}

const statement = (r: FeedRow) => ({ price: r.priceAmount, currency: r.priceCurrency, availability: r.availability });

function urlKey(url: string | null, base?: string | null): string | null {
  if (!url) return null;
  try {
    const u = base ? new URL(url, base) : new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    const path = u.pathname.replace(/\/+$/, "") || "/";
    const params = [...u.searchParams.entries()].sort(([a, av], [b, bv]) => (a === b ? av.localeCompare(bv) : a.localeCompare(b)));
    const search = params.length ? `?${new URLSearchParams(params).toString()}` : "";
    return `${u.origin.toLowerCase()}${path}${search}`;
  } catch {
    return null;
  }
}

function originOf(url: string | null, base?: string | null): string | null {
  if (!url) return null;
  try {
    const u = base ? new URL(url, base) : new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.origin.toLowerCase() : null;
  } catch {
    return null;
  }
}

function feedConsistency(ctx: AuditContext, samples: Sample[]): AuditFinding {
  const id = "commerce.feed_consistency";
  const field = "feed price, currency, availability";
  const rows = ctx.feed?.rows;
  if (!rows) return finding(ctx, id, "unknown", { field, observed: "No feed supplied" });
  if (!rows.length) return finding(ctx, id, "unknown", { field, observed: "No items parsed from the feed" });

  const problems: string[] = [];
  const byId = new Map<string, FeedRow>();
  for (const r of rows) {
    if (!r.id) continue;
    const seen = byId.get(r.id);
    if (!seen) byId.set(r.id, r);
    else {
      const diff = differences(statement(seen), statement(r));
      problems.push(`duplicate id ${r.id}${diff.length ? `: ${diff.join(", ")}` : ""}`);
    }
  }

  let matched = 0;
  // Preserve origin, pathname and sorted query parameters; mark duplicate URLs ambiguous so distinct variants are never conflated.
  const byUrl = new Map<string, FeedRow | null>();
  for (const r of rows) {
    const key = urlKey(r.link);
    if (!key) continue;
    byUrl.set(key, byUrl.has(key) ? null : r);
  }
  for (const { page, product } of samples) {
    if (!product) continue;
    const sampleUrl = product.url ?? page.url;
    const sampleOrigin = originOf(sampleUrl, page.url);
    let row: FeedRow | undefined;
    if (product.sku) {
      const bySku = byId.get(product.sku);
      if (bySku) {
        const rowOrigin = originOf(bySku.link);
        if (!sampleOrigin || !rowOrigin || sampleOrigin === rowOrigin) row = bySku;
      }
    }
    if (!row) {
      const key = urlKey(sampleUrl, page.url);
      const byLink = key ? byUrl.get(key) : undefined;
      if (byLink && (!product.sku || !byLink.id || byLink.id === product.sku)) row = byLink;
    }
    if (!row) continue;
    matched++;
    const schema = { price: splitPrice(product.price).amount, currency: product.priceCurrency, availability: product.availability };
    for (const d of differences(schema, statement(row))) problems.push(`page vs feed, ${row.id ?? pageLabel(page)}: ${d}`);
  }

  // With page data but no matching row, agreement was never tested.
  if (!problems.length && ctx.mode !== "feed" && !matched) {
    return finding(ctx, id, "unknown", { field, observed: "No feed row matches a sampled product by SKU or URL" });
  }
  return finding(ctx, id, problems.length ? "gap" : "pass", {
    field,
    observed: problems.length ? `${problems.length} conflict(s); first: ${problems[0]}` : matched ? `${matched} matched product(s) agree` : `${rows.length} row(s), no conflicting ids`,
    samples: problems,
  });
}

function feedPack(ctx: AuditContext): AuditFinding[] {
  return [
    finding(ctx, "commerce.product_jsonld", "not_applicable", { field: "@type=Product", observed: "Feed input has no page markup" }),
    rowCheck(ctx, "commerce.offer_fields", "price, currency, availability", (r) => {
      const missing = [!r.priceAmount && "price", !r.priceCurrency && "ISO currency", !r.availability && "availability"].filter(Boolean);
      return missing.length ? `missing ${missing.join(", ")}` : null;
    }),
    rowCheck(ctx, "commerce.identifiers", "gtin, mpn, brand", identifierProblem),
    finding(ctx, "commerce.price_alignment", "not_applicable", { field: "offers.price", observed: "Feed input has no visible page price" }),
    rowCheck(ctx, "commerce.shipping_details", "shipping", (r) => (r.shipping ? null : "no shipping")),
    finding(ctx, "commerce.return_policy", "unknown", { field: "hasMerchantReturnPolicy", observed: "Feeds do not carry a return policy" }),
    feedConsistency(ctx, []),
  ];
}

export function commercePack(ctx: AuditContext): AuditFinding[] {
  if (ctx.mode === "feed") return feedPack(ctx);
  const samples = productSamples(ctx);
  const jsonldId = "commerce.product_jsonld";
  const jsonldField = "@type=Product";

  if (!samples.length) {
    return [
      noProductPage(ctx, jsonldId, jsonldField),
      ...DEPENDENT.map(([id, field]) => noProductPage(ctx, id, field)),
      feedConsistency(ctx, samples),
    ];
  }

  const lacking = samples.filter((s) => !s.product || !s.product.name || !s.product.hasOffer);
  const invalid = samples.reduce((n, s) => n + s.page.doc.jsonLd.filter((b) => !b.ok).length, 0);
  const jsonld = finding(ctx, jsonldId, lacking.length ? "gap" : "pass", {
    field: jsonldField,
    url: (lacking[0] ?? samples[0]!).page.url,
    httpStatus: (lacking[0] ?? samples[0]!).page.httpStatus,
    observed:
      (lacking.length
        ? `${lacking.length} of ${samples.length} product page(s) lack Product JSON-LD with a name and offer`
        : `Product JSON-LD on ${samples.length} page(s)`) + (invalid ? `; ${invalid} invalid JSON-LD block(s)` : ""),
    samples: samples.map((s) => `${pageLabel(s.page)}: ${s.product ? (s.product.name ?? "(no name)") : "no Product node"}`),
  });

  if (!samples.some((s) => s.product)) {
    return [
      jsonld,
      ...DEPENDENT.map(([id, field]) => finding(ctx, id, "unknown", { field, observed: "No Product JSON-LD to read" })),
      feedConsistency(ctx, samples),
    ];
  }

  return [
    jsonld,
    check(ctx, "commerce.offer_fields", "offers", samples, offerProblem),
    check(ctx, "commerce.identifiers", "gtin, mpn, brand", samples, identifierProblem),
    priceAlignment(ctx, samples),
    check(ctx, "commerce.shipping_details", "offers.shippingDetails", samples, (p) => (p.hasShipping ? null : "no shippingDetails")),
    check(ctx, "commerce.return_policy", "offers.hasMerchantReturnPolicy", samples, (p) => (p.hasReturnPolicy ? null : "no return policy")),
    feedConsistency(ctx, samples),
  ];
}
