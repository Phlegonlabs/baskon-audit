// Copy-ready patches. Only observed values are filled in. Everything else is a
// "<...>" placeholder: we never invent prices, stock, policies, identifiers or
// any other merchant term.

import { clean } from "./packs/context.ts";
import type { ProductObservation } from "./parsers/html.ts";
import { AI_BOTS, getPlatform } from "./registry.ts";
import type { AuditPatches, Platform } from "./types.ts";

export interface PatchInput {
  /** Store origin, or null when unknown. */
  origin: string | null;
  platform: Platform;
  storeName?: string | null;
  storeDescription?: string | null;
  products?: Array<ProductObservation & { pageUrl?: string | null }>;
  /** Bot names (as in the registry) that are disallowed today. */
  blockedBots?: string[];
  sitemapUrls?: string[];
}

const UNKNOWN_ORIGIN = "https://<your-store-domain>";

const value = (v: string | null | undefined, max: number, placeholder: string): string => clean(v ?? "", max) || placeholder;

/** Stops a value from closing, or opening, a <script> or HTML comment when pasted into a page. */
export function escapeForScript(json: string): string {
  return json.replace(/<(?=[/!]|script)/gi, "\\u003c");
}

function availabilityUrl(raw: string | null | undefined): string {
  const key = (raw ?? "").toLowerCase().replace(/^https?:\/\/schema\.org\//, "").replace(/[^a-z]/g, "");
  const known: Record<string, string> = {
    instock: "InStock", outofstock: "OutOfStock", preorder: "PreOrder", backorder: "BackOrder",
    soldout: "SoldOut", discontinued: "Discontinued", limitedavailability: "LimitedAvailability",
  };
  return known[key] ? `https://schema.org/${known[key]}` : "<availability, e.g. https://schema.org/InStock or https://schema.org/OutOfStock>";
}

export function buildJsonLdPatch(input: PatchInput): string {
  const p = input.products?.[0];
  const currency = value(p?.priceCurrency, 16, "<ISO 4217 currency of this price>");
  const product: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: value(p?.name, 200, "<product name>"),
  };
  if (p?.description) product["description"] = clean(p.description, 300);
  if (p?.image) product["image"] = clean(p.image, 500);
  product["sku"] = value(p?.sku, 120, "<your SKU>");
  product["gtin"] = value(p?.gtin, 64, "<GTIN barcode from your catalog; delete this line if the product has none>");
  if (p?.mpn) product["mpn"] = clean(p.mpn, 120);
  product["brand"] = { "@type": "Brand", name: value(p?.brand, 120, "<brand name>") };
  product["offers"] = {
    "@type": "Offer",
    url: value(p?.url ?? p?.pageUrl, 500, "<https URL of this product page>"),
    price: value(p?.price, 32, "<price, digits only, as shown to shoppers>"),
    priceCurrency: currency,
    availability: availabilityUrl(p?.availability),
    shippingDetails: {
      "@type": "OfferShippingDetails",
      shippingRate: { "@type": "MonetaryAmount", value: "<shipping cost>", currency },
      shippingDestination: { "@type": "DefinedRegion", addressCountry: "<ISO 3166-1 country you ship to>" },
    },
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      applicableCountry: "<ISO 3166-1 country this policy covers>",
      returnPolicyCategory: "<your policy, e.g. https://schema.org/MerchantReturnFiniteReturnWindow or MerchantReturnNotPermitted>",
      merchantReturnDays: "<return window in days, if finite>",
    },
  };
  return `<script type="application/ld+json">\n${escapeForScript(JSON.stringify(product, null, 2))}\n</script>`;
}

export function buildRobotsTxtPatch(input: PatchInput): string {
  const origin = input.origin ?? UNKNOWN_ORIGIN;
  const paths = getPlatform(input.platform).productPaths;
  const blocked = new Set((input.blockedBots ?? []).map((b) => b.toLowerCase()));
  // Only reopen agents that answer or shop for people. Training crawlers stay as the owner set them.
  const answering = AI_BOTS.filter((b) => b.purpose !== "training");
  const reopen = answering.filter((b) => blocked.has(b.name.toLowerCase()));
  const targets = reopen.length ? reopen : answering.filter((b) => b.name !== "Googlebot");
  const keptTraining = AI_BOTS.filter((b) => b.purpose === "training" && blocked.has(b.name.toLowerCase()));

  const out = [
    reopen.length
      ? `# Reopens product pages to shopping and search agents that are blocked today (${reopen.map((b) => b.name).join(", ")}).`
      : "# Explicitly allows shopping and search agents to read product pages.",
    "# Replace any existing group for these agents, and copy in other Disallow lines from your \"User-agent: *\" group.",
  ];
  if (keptTraining.length) out.push(`# Training crawlers you block (${keptTraining.map((b) => b.name).join(", ")}) are left as you set them.`);
  out.push("");
  for (const bot of targets) {
    out.push(`User-agent: ${bot.name}`, ...paths.map((p) => `Allow: ${p}`));
    out.push("Disallow: /cart", "Disallow: /checkout", "Disallow: /account", "");
  }
  const sitemaps = input.sitemapUrls?.length ? input.sitemapUrls.slice(0, 3) : [`${origin}/sitemap.xml`];
  for (const s of sitemaps) out.push(`Sitemap: ${clean(s, 500)}`);
  return out.join("\n");
}

const linkText = (s: string) => clean(s, 120).replace(/[[\]()<>]/g, "");
const linkUrl = (s: string) => clean(s, 500).replace(/[ ()<>[\]]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`);

export function buildLlmsTxtPatch(input: PatchInput): string {
  const origin = input.origin ?? UNKNOWN_ORIGIN;
  const lines = [
    `# ${clean(input.storeName ?? "", 120).replace(/^#+\s*/, "") || "<store name>"}`,
    `> ${value(input.storeDescription, 240, "<one sentence: what you sell and where you ship>")}`,
    "",
  ];
  // JSON-LD often carries a relative url; the page address is then the usable link.
  const products = (input.products ?? [])
    .flatMap((p) => {
      const link = [p.url, p.pageUrl].find((u) => /^https:\/\//i.test(u ?? ""));
      return p.name && link ? [{ ...p, name: p.name, link }] : [];
    })
    .slice(0, 10);
  if (products.length) {
    lines.push("## Products");
    for (const p of products) {
      const price = p.price ? `: ${clean(p.price, 32)}${p.priceCurrency ? ` ${clean(p.priceCurrency, 16)}` : ""}` : "";
      lines.push(`- [${linkText(p.name)}](${linkUrl(p.link)})${price}`);
    }
    lines.push("");
  }
  lines.push("## Catalog");
  const sitemaps = input.sitemapUrls?.length ? input.sitemapUrls.slice(0, 3) : [`${origin}/sitemap.xml`];
  const placeholderSitemap = `${UNKNOWN_ORIGIN}/sitemap.xml`;
  for (const s of sitemaps) lines.push(`- [Sitemap](${s === placeholderSitemap ? s : linkUrl(s)})`);
  lines.push("", "## Policies");
  lines.push("- Shipping: <rates, regions and delivery times, with a link>");
  lines.push("- Returns: <return window and conditions, with a link>");
  lines.push("- Privacy: <link to your privacy policy>");
  lines.push("- Contact: <support email or contact page>");
  return lines.join("\n");
}

export function buildPatches(input: PatchInput): AuditPatches {
  const platform = getPlatform(input.platform);
  return {
    jsonld: buildJsonLdPatch(input),
    robotsTxt: buildRobotsTxtPatch(input),
    llmsTxt: buildLlmsTxtPatch(input),
    where: {
      platform: platform.id,
      jsonld: platform.editLocations.jsonld,
      robotsTxt: platform.editLocations.robotsTxt,
      llmsTxt: platform.editLocations.llmsTxt,
    },
  };
}
