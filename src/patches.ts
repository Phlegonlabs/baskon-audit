// Copy-ready patches. Only observed values are filled in. Everything else is a
// "<...>" placeholder: we never invent prices, stock, policies, identifiers or
// any other merchant term.

import { clean } from "./packs/context.ts";
import { isoCode, priceText, type ProductObservation, type StorePolicies } from "./parsers/html.ts";
import { AI_BOTS, getPlatform } from "./registry.ts";
import type { AuditPatches, Platform } from "./types.ts";

export interface PatchInput {
  /** Store origin, or null when unknown. */
  origin: string | null;
  platform: Platform;
  storeName?: string | null;
  storeDescription?: string | null;
  /** Products observed: they fill llms.txt and show the store's currency. */
  products?: Array<ProductObservation & { pageUrl?: string | null }>;
  /** What the product pages read already say. Leave out when no page was read. */
  productData?: "complete" | "incomplete";
  /** Shipping and returns the store already states: the fix leaves them out. */
  stated?: StorePolicies;
  /** Bot names (as in the registry) that are disallowed today. */
  blockedBots?: string[];
  sitemapUrls?: string[];
}

const UNKNOWN_ORIGIN = "https://<your-store-domain>";

/**
 * Stops a value from ending the script, opening an HTML comment, or starting a Liquid, Handlebars, Jinja, PHP or
 * ERB tag when pasted into a page or a theme. The JSON still reads back to the same value.
 */
export function escapeForScript(json: string): string {
  return json.replace(/<(?=[/!?%]|script)/gi, "\\u003c").replace(/\{(?=[{%#])/g, "\\u007b");
}

// Shipping and returns are stated once for the whole store, the way Google documents it for terms that cover most
// products. One block fits every platform, holds no product data, and stays true when a price or a product changes.
// https://developers.google.com/search/docs/appearance/structured-data/shipping-policy
// https://developers.google.com/search/docs/appearance/structured-data/return-policy
const SHIP_TO_COUNTRY = "<two-letter code of the country you ship to, e.g. US>";
const RETURN_DAYS = "<return days, e.g. 30. Delete this line if you take no returns>";
const RETURN_POLICY_CATEGORY =
  "<https://schema.org/MerchantReturnFiniteReturnWindow, or https://schema.org/MerchantReturnNotPermitted if you take no returns>";

/** The store's own currency, printed by Shopify. The price on the page may follow the shopper, a cost typed by the merchant must not. */
const SHOPIFY_STORE_CURRENCY = "{{ shop.currency | json }}";

/** Shopify's own product data: every product and variant with its price, currency and stock. https://shopify.dev/docs/api/liquid/filters/structured_data */
const SHOPIFY_PRODUCT_LIQUID = `<script type="application/ld+json">
  {{ product | structured_data }}
</script>`;

/**
 * Shopify's documented robots.txt.liquid loop, unchanged. The file replaces the generated robots.txt, so without the
 * loop the store would lose Shopify's own rules and sitemap line.
 * https://shopify.dev/docs/storefronts/themes/architecture/templates/robots-txt-liquid
 */
const SHOPIFY_DEFAULT_ROBOTS_LIQUID = `{% for group in robots.default_groups %}
  {{- group.user_agent -}}

  {% for rule in group.rules %}
    {{- rule -}}
  {% endfor %}

  {%- if group.sitemap != blank -%}
    {{ group.sitemap }}
  {%- endif -%}
{% endfor %}`;

/** The terms the store doesn't state yet. A second statement of the others could only contradict them. */
const missingTerms = ({ stated }: PatchInput): StorePolicies => ({ shipping: !stated?.shipping, returns: !stated?.returns });

/** The store's shipping and return terms, with blanks for what only the merchant knows. */
function storeBlock(input: PatchInput, needs: StorePolicies): string {
  const name = clean(input.storeName ?? "", 120);
  const block = (currency: string, costIn: string) => {
    const shipping = {
      hasShippingService: {
        "@type": "ShippingService",
        shippingConditions: {
          "@type": "ShippingConditions",
          shippingDestination: { "@type": "DefinedRegion", addressCountry: SHIP_TO_COUNTRY },
          // The blank names the currency printed next to it, so the number and the currency can't disagree.
          shippingRate: { "@type": "MonetaryAmount", currency, value: `<shipping cost in ${costIn}, e.g. 40 or 4.99, 0 if free>` },
        },
      },
    };
    // The days come before the category, so that deleting their line leaves valid JSON.
    const returns = {
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: SHIP_TO_COUNTRY,
        merchantReturnDays: RETURN_DAYS,
        returnPolicyCategory: RETURN_POLICY_CATEGORY,
      },
    };
    const terms = {
      "@context": "https://schema.org",
      "@type": "OnlineStore",
      ...(name ? { name } : {}),
      ...(input.origin ? { url: input.origin } : {}),
      ...(needs.shipping ? shipping : {}),
      ...(needs.returns ? returns : {}),
    };
    return `<script type="application/ld+json">\n${escapeForScript(JSON.stringify(terms, null, 2))}\n</script>`;
  };
  if (input.platform === "Shopify") {
    return block("SHOP_CURRENCY", "your store currency").replace('"currency": "SHOP_CURRENCY"', `"currency": ${SHOPIFY_STORE_CURRENCY}`);
  }
  const code = input.products?.map((p) => isoCode((p.priceCurrency ?? "").trim())).find((c) => /^[A-Z]{3}$/.test(c));
  return code ? block(code, code) : block("<currency code, e.g. USD>", "that currency");
}

/**
 * Most platforms print product data themselves and leave out shipping and returns, so the usual fix is one block for
 * the whole store. Only Shopify has product code that works for every product as pasted. Elsewhere one product's
 * details would show up on all of them, because a product page is a template that every product shares.
 */
export function buildJsonLdPatch(input: PatchInput): string {
  const needs = missingTerms(input);
  const code = [
    input.platform === "Shopify" && input.productData === "incomplete" && SHOPIFY_PRODUCT_LIQUID,
    (needs.shipping || needs.returns) && storeBlock(input, needs),
  ].filter(Boolean);
  return code.join("\n") || `<!-- ${NOTHING_TO_PASTE} -->`;
}

const FILL_IN = {
  terms: "Replace each <...>, the < and > too, with your own terms. Keep the quotation marks, and write numbers without a currency sign or unit.",
  // Google asks shops that can't give the exact shipping cost to match it or go slightly over:
  // https://support.google.com/merchants/answer/6324484
  shipping: "If you ship to several countries, name the one most orders go to. If shipping there depends on the order, give the most it usually costs.",
  returns: "The last one is your return rule: keep only the first web address if you take returns. If you don't, keep only the second and delete the line with the days.",
};
const NOTHING_TO_PASTE = "Nothing to paste: your store already states its shipping and returns.";
/** Someone who reads only the line that says "save" would publish the blanks, so it names them. */
const namingBlanks = (place: string): string => place.replace(/,? and (?=(?:save|publish|apply)\.)/, ", fill in each <...> as explained below, and ");

/** Where the JSON-LD goes, and how missing product data gets back on the page. */
function whereJsonLd(input: PatchInput): string {
  const { jsonld, productData } = getPlatform(input.platform).editLocations;
  const needs = missingTerms(input);
  const needsTerms = needs.shipping || needs.returns;
  const needsProduct = input.productData === "incomplete";
  const everyProduct = needsProduct && input.platform === "Shopify";
  const [place = "", onlySome] = (everyProduct ? productData : needsTerms ? jsonld : NOTHING_TO_PASTE).split("\n");
  const blanks = [needsTerms && FILL_IN.terms, needs.shipping && FILL_IN.shipping, needs.returns && FILL_IN.returns];
  return [
    needsTerms ? namingBlanks(place) : place,
    blanks.filter(Boolean).join(" "),
    onlySome,
    needsProduct && !everyProduct && `${needsTerms ? "That covers shipping and returns. " : ""}${productData}`,
  ]
    .filter(Boolean)
    .join("\n");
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
  // On Shopify this text is a Liquid template: its own loop prints the sitemap, and nothing from the store goes in.
  if (input.platform === "Shopify") return `${SHOPIFY_DEFAULT_ROBOTS_LIQUID}\n\n${out.join("\n").trimEnd()}\n`;
  const sitemaps = input.sitemapUrls?.length ? input.sitemapUrls.slice(0, 3) : [`${origin}/sitemap.xml`];
  for (const s of sitemaps) out.push(`Sitemap: ${clean(s, 500)}`);
  return out.join("\n");
}

/** A value from the store in a Markdown file: one line that can't hold a link or a tag of its own. On Shopify the file is a Liquid template. */
const inMarkdown = (s: string | null | undefined, max: number) => clean(s ?? "", max).replace(/[[\]<>{}]/g, "");
const linkUrl = (s: string) => clean(s, 500).replace(/[ ()<>[\]{}]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`);

export function buildLlmsTxtPatch(input: PatchInput): string {
  const origin = input.origin ?? UNKNOWN_ORIGIN;
  const lines = [
    `# ${inMarkdown(input.storeName, 120).replace(/^#+\s*/, "") || "<store name>"}`,
    `> ${inMarkdown(input.storeDescription, 240) || "<one sentence: what you sell and where you ship>"}`,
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
      const price = inMarkdown(priceText(p), 48);
      lines.push(`- [${inMarkdown(p.name, 120)}](${linkUrl(p.link)})${price && `: ${price} ${isoCode(inMarkdown(p.priceCurrency, 16))}`.trimEnd()}`);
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
      jsonld: whereJsonLd(input),
      robotsTxt: platform.editLocations.robotsTxt,
      llmsTxt: platform.editLocations.llmsTxt,
    },
  };
}
