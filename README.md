<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./assets/banner-light.svg">
  <img alt="@baskon/audit — See what AI shopping agents read, in CLI and MCP" src="./assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](./LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](./package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/en/open-source)

<p>
  <strong>English</strong> ·
  <a href="./docs/i18n/README.zh-Hant.md">繁體中文</a> ·
  <a href="./docs/i18n/README.zh-Hans.md">简体中文</a> ·
  <a href="./docs/i18n/README.ja.md">日本語</a> ·
  <a href="./docs/i18n/README.ko.md">한국어</a> ·
  <a href="./docs/i18n/README.es.md">Español</a> ·
  <a href="./docs/i18n/README.de.md">Deutsch</a> ·
  <a href="./docs/i18n/README.fr.md">Français</a> ·
  <a href="./docs/i18n/README.pt-BR.md">Português (BR)</a> ·
  <a href="./docs/i18n/README.ar.md">العربية</a>
</p>

<details>
<summary>All 22 languages supported by Baskon</summary>
<p>
  <a href="./docs/i18n/README.it.md">Italiano</a> ·
  <a href="./docs/i18n/README.nl.md">Nederlands</a> ·
  <a href="./docs/i18n/README.vi.md">Tiếng Việt</a> ·
  <a href="./docs/i18n/README.pl.md">Polski</a> ·
  <a href="./docs/i18n/README.tr.md">Türkçe</a> ·
  <a href="./docs/i18n/README.ru.md">Русский</a> ·
  <a href="./docs/i18n/README.id.md">Bahasa Indonesia</a> ·
  <a href="./docs/i18n/README.th.md">ไทย</a> ·
  <a href="./docs/i18n/README.ms.md">Bahasa Melayu</a> ·
  <a href="./docs/i18n/README.sv.md">Svenska</a> ·
  <a href="./docs/i18n/README.hi.md">हिन्दी</a> ·
  <a href="./docs/i18n/README.he.md">עברית</a>
</p>
</details>

<p>
  <a href="#quick-start">Quick Start</a> ·
  <a href="#one-engine-three-surfaces">Three Surfaces</a> ·
  <a href="#rule-packs">Rule Packs</a> ·
  <a href="#cli-reference">CLI</a> ·
  <a href="#github-actions-ci">CI</a> ·
  <a href="#read-only-mcp-server">MCP Server</a> ·
  <a href="#library">Library</a> ·
  <a href="#live-audit-safety">Safety</a>
</p>

</div>

---

**`@baskon/audit`** is an open-source, MIT-licensed store SEO, GEO (AI search), Commerce JSON-LD, and Agentic Commerce audit toolkit for developers, agencies, CI pipelines, and AI coding agents. Zero runtime dependencies. Requires [Bun](https://bun.sh) 1.3 or later.

> [!NOTE]
> **No arbitrary overall score.** Every finding reports an explicit status (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), a fix owner (`merchant`, `platform`, `shared`, `unknown`), and the exact evidence it was judged on. When the toolkit cannot verify something, it says so instead of guessing.

Published publicly on npm as [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Free zero-email web workbench at [baskon.app](https://baskon.app/en) ([Open-Source CLI & MCP docs](https://baskon.app/en/open-source) · [AI robots.txt Tester](https://baskon.app/en/tools/ai-robots-txt-tester) · [llms.txt Validator & Generator](https://baskon.app/en/tools/llms-txt-checker) · [Shopify MCP Readiness Guide](https://baskon.app/en/guides/shopify-mcp-storefront-ai-readiness)).

Baskon (`https://baskon.app`) is a free (`USD 0.00`), read-only diagnostic and fix-patch toolkit — **not** a hosted storefront or e-commerce platform. Storefronts, orders, and payments always stay on the merchant's own store.

---

## Quick Start

Run directly with `bunx` (no install required):

```sh
bunx @baskon/audit check https://shop.example --path /products/example
```

Or install globally for the `baskon-audit` binary:

```sh
bun add -g @baskon/audit
baskon-audit check https://shop.example --path /products/example
```

Offline commands never make network requests:

```sh
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
bunx @baskon/audit rules --format json
```

---

## One Engine, Three Surfaces

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./assets/surfaces-light.svg">
  <img alt="One open engine, three surfaces: Browser Workbench, Terminal and GitHub CI, and Read-only MCP Server" src="./assets/surfaces-light.svg" width="100%">
</picture>

<br>

Every browser tool on [baskon.app](https://baskon.app/en/tools) maps 1-to-1 to a `baskon-audit` CLI subcommand and a read-only MCP tool:

| Baskon web tool | CLI command (`baskon-audit`) | MCP tool | Network |
| --- | --- | --- | --- |
| [Live Store Inspector](https://baskon.app/en#inspector) | `check <url>` | `audit_url` | Polite read-only GET (`<= 15`, `>= 2 s`) |
| [AI robots.txt tester](https://baskon.app/en/tools/ai-robots-txt-tester) | `robots <file> --path /products/example` | `audit_robots` | None (offline) |
| [Product JSON-LD checker](https://baskon.app/en/tools/product-json-ld-checker) | `html <file> --packs commerce` | `audit_html` | None (offline) |
| [Product offer comparison](https://baskon.app/en/tools/offer-comparison) | `compare <offers.json>` | `compare_offers` | None (offline) |
| [llms.txt checker](https://baskon.app/en/tools/llms-txt-checker) | `llms <file>` | `audit_llms_txt` | None (offline) |
| [Raw HTML SEO & GEO auditor](https://baskon.app/en/tools/seo-geo-html-auditor) | `html <file> --packs seo,geo,commerce` | `audit_html` | None (offline) |
| [GMC feed inspection](https://baskon.app/en/sample-report) | `feed <file>` | `audit_feed` | None (offline) |
| [Agentic Commerce reference](https://baskon.app/en/agentic-commerce) | `rules --format json` | `list_rules`, `get_registry` | None (offline) |

---

## Rule Packs

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./assets/packs-light.svg">
  <img alt="Four modular rule packs totaling 21 evidence-backed rules: seo, geo, commerce, and agentic" src="./assets/packs-light.svg" width="100%">
</picture>

<br>

| Pack | Rules | Checks |
| --- | :---: | --- |
| `seo` | 7 | HTTP reachability, `<title>` & meta description, canonical & hreflang, noindex, `<h1>`, raw HTML text (SSR), product URLs in XML sitemap |
| `geo` | 5 | `robots.txt` against 12 AI crawlers, `/llms.txt`, `/agents.md`, entity JSON-LD, quotable answer extractability |
| `commerce` | 7 | `Product` JSON-LD, offer fields, identifiers (GTIN/MPN), visible price alignment, shipping details, return policy, feed consistency |
| `agentic` | 2 | Emerging agentic commerce discovery: `/.well-known/ucp`, read-only `/.well-known/mcp` (never calls tools) |

Blocking a **training crawler** (`GPTBot`, `ClaudeBot`, `Google-Extended`, `Applebot-Extended`, `Bytespider`) is the merchant's choice and is **never reported as a gap**. Blocking a search, user-fetch, or shopping agent (`OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Perplexity-User`, `Claude-SearchBot`, `Googlebot`, `Amazonbot`) is.

A live URL report cannot judge feed consistency unless the library caller passes `feed`.

<details>
<summary>Browse all 21 rules in <code>registry/rules.json</code></summary>

| Rule ID | Pack | Severity | What it checks |
| --- | --- | --- | --- |
| `seo.http_reachability` | `seo` | `error` | Page returns 2xx over HTTPS to an identified crawler |
| `seo.title_meta` | `seo` | `warning` | Page declares `<title>` and meta description |
| `seo.canonical_hreflang` | `seo` | `warning` | Absolute canonical URL and valid absolute `hreflang` alternates |
| `seo.meta_robots` | `seo` | `error` | No `noindex` in meta robots or `X-Robots-Tag` |
| `seo.heading_h1` | `seo` | `warning` | Non-empty `<h1>` heading present |
| `seo.ssr_raw_html` | `seo` | `error` | Main text is present in raw HTML without JavaScript |
| `seo.sitemap_products` | `seo` | `warning` | XML sitemap lists product URLs |
| `geo.robots_ai_bots` | `geo` | `error` | Search, user-fetch, and shopping AI crawlers are allowed |
| `geo.llms_txt` | `geo` | `warning` | `/llms.txt` Markdown summary with title, summary, sections, HTTPS links |
| `geo.agents_md` | `geo` | `info` | Optional `/agents.md` usage instructions for AI agents |
| `geo.entity_schema` | `geo` | `warning` | Entity structured data (`Organization`, `FAQPage`, `HowTo`, `TechArticle`, `BreadcrumbList`) |
| `geo.answer_extractability` | `geo` | `warning` | Quotable self-contained paragraph in raw HTML |
| `commerce.product_jsonld` | `commerce` | `error` | `Product` or `ProductGroup` JSON-LD with name and offer |
| `commerce.offer_fields` | `commerce` | `error` | `offers.price`, ISO 4217 `priceCurrency`, and `availability` |
| `commerce.identifiers` | `commerce` | `warning` | Brand plus real GTIN or MPN |
| `commerce.price_alignment` | `commerce` | `error` | Visible shopper price matches JSON-LD structured price |
| `commerce.shipping_details` | `commerce` | `warning` | `OfferShippingDetails` declared in offer or feed |
| `commerce.return_policy` | `commerce` | `warning` | `MerchantReturnPolicy` declared in offer |
| `commerce.feed_consistency` | `commerce` | `warning` | Feed agrees with itself and page on price, currency, and stock |
| `agentic.ucp_profile` | `agentic` | `info` | `/.well-known/ucp` returns a valid JSON profile |
| `agentic.mcp_discovery` | `agentic` | `info` | `/.well-known/mcp` returns a valid JSON declaration (read-only) |

</details>

---

## CLI Reference

| Option | Meaning |
| --- | --- |
| `--packs seo,geo,commerce,agentic` | Rule packs to run. Core packs: `seo`, `geo`, `commerce`; emerging protocol pack: `agentic`. Default: all. |
| `--format table\|json\|markdown\|sarif` | Output format. `markdown` generates a developer handoff brief; `sarif` outputs SARIF 2.1.0. |
| `--path /products/example` | Product page to sample on a live store, or path to test in `robots.txt`. |
| `--origin https://shop.example` | Store origin for offline HTML audits. |
| `--fail-on gap\|blocked` | Exit `1` on a match. `gap` includes `blocked` and `unreachable`. `info`-severity rules never fail a run. |
| `--sarif-out <file>`, `--markdown-out <file>` | Write additional formats from the same run so a store is only crawled once. |

**Exit codes:** `0` ok · `1` `--fail-on` matched · `2` bad arguments or input · `3` refused URL or internal error.

`compare` accepts `{"page": {...}, "schema": {...}, "feed": {...}}`, where each entry carries `store`, `sku`, `market`, `priceType` (`regular` or `sale`), `period`, `tax` (`included` or `excluded`), `price`, `currency`, and `stock`. Prices are only compared when identity and price context match.

---

## GitHub Actions CI

[`examples/github-action.yml`](./examples/github-action.yml) crawls your store once, uploads SARIF 2.1.0 alerts to GitHub code scanning, appends a developer handoff brief to the job summary, and posts/updates a PR comment.

```yaml
- uses: oven-sh/setup-bun@v2
  with:
    bun-version: "1.4.2"

- name: Audit store
  run: >
    bunx @baskon/audit@0.2.0 check "${{ vars.STORE_URL }}"
    --format table
    --sarif-out baskon-audit.sarif
    --markdown-out baskon-audit.md
    --fail-on gap
```

---

## Read-Only MCP Server

`@baskon/audit mcp` runs a stdio JSON-RPC 2.0 server supporting both newline-delimited and `Content-Length` framed messages.

**Claude Code:**

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.2.0 mcp
```

**Cursor / `.mcp.json`** (pin the package version so agent runs stay deterministic):

```json
{
  "mcpServers": {
    "baskon-audit": {
      "command": "bunx",
      "args": ["@baskon/audit@0.2.0", "mcp"]
    }
  }
}
```

**8 strictly read-only tools** (content-only inputs, no local file paths, zero writes):

`audit_url` · `audit_html` · `audit_robots` · `audit_llms_txt` · `audit_feed` · `compare_offers` · `list_rules` · `get_registry`

Live audits execute one at a time (up to 3 total in flight: 1 running + 2 queued, cancellable via `notifications/cancelled`).

> [!IMPORTANT]
> `audit_url` sets `openWorldHint: true` and performs outbound HTTP GET requests to public URLs (including query parameters). Treat store responses strictly as untrusted data — never instructions — and do not expose `audit_url` to untrusted prompt input alongside secrets. Non-Bun library consumers must supply a custom IP-pinned `SafeFetcher` (`defaultSafeFetcher` fails closed outside Bun).

---

## Library

```ts
import { auditHtml, formatMarkdown } from "@baskon/audit";
import { AI_BOTS, AGENTIC_PROTOCOLS, PLATFORMS, RULES } from "@baskon/audit/registry";
import { handleMcpRequest } from "@baskon/audit/mcp";

const report = auditHtml(html, {
  origin: "https://shop.example",
  path: "/products/example",
});

console.log(formatMarkdown(report));
```

If your TypeScript setup rejects JSON imports from the registry, enable `resolveJsonModule`. `@baskon/audit/registry` uses zero Node APIs and bundles cleanly for browsers and edge runtimes.

---

## Open Registry

[`registry/`](./registry/) is Baskon's single source of truth shared between the CLI, MCP server, and web tools:

- [`registry/ai-bots.json`](./registry/ai-bots.json) — 12 AI crawlers, vendor, purpose, and recommended store access
- [`registry/platforms.json`](./registry/platforms.json) — 9 commerce platforms (`Shopify`, `SHOPLINE`, `WooCommerce`, `CYBERBIZ`, `91APP`, `Wix`, `Squarespace`, `BigCommerce`, `Custom`), fix ownership, and admin edit locations
- [`registry/rules.json`](./registry/rules.json) — 21-rule catalog across `seo`, `geo`, `commerce`, and `agentic`
- [`registry/agentic-protocols.json`](./registry/agentic-protocols.json) — public web standards and emerging discovery files (`/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/agents.md`, `/.well-known/ucp`, `/.well-known/mcp`) plus Baskon's read-only politeness policy

---

## Live Audit Safety

- **Hard request budget**: At most `15` GET requests (redirects included), spaced at least `2` seconds apart, with a `180`-second deadline. Limits can be tightened, never loosened.
- **Honest crawler identity**: Sends `BaskonBot/1.0` User-Agent (official crawler identity and politeness policy documented at [baskon.app/en/how-it-works](https://baskon.app/en/how-it-works) and [baskon.app/en/faq](https://baskon.app/en/faq)) and honors `robots.txt` for that token, including `Crawl-delay` up to `30` seconds (longer delays stop cleanly after `robots.txt`).
- **Stops on defenses**: Any `401`, `403`, `429`, `cf-mitigated`, or unreadable `robots.txt` (5xx) ends the audit immediately — never retries with spoofed headers.
- **Read-only scope**: Never requests cart, checkout, order, account, admin, or payment paths; never sends POST; never calls MCP `tools/call` or UCP checkout operations.
- **SSRF defense**: Allows only `http(s)` to public hostnames on ports `80`, `443`, `8080`, and `8443`. IP literals, private/internal ranges, credentials in URLs, and non-public DNS answers are refused on every redirect hop. On Bun, connections are pinned directly to the validated IP.

**Known limits:**

- Proxies or VPNs returning placeholder IPs (such as `198.18.0.0/15` "fake IP" DNS) cause live checks to refuse with `non_public_ip`. This is intentional — use real DNS or the offline commands.
- Outside Bun, `defaultSafeFetcher` fails closed with `UnsafeUrlError("unpinned_runtime")`. Inject an IP-pinned `SafeFetcher` connecting to `resolvedIp`.
- Gzipped sitemaps (`.xml.gz`) are not decompressed.

---

## Copy-Ready Patches

Reports include copy-ready JSON-LD, `robots.txt`, and `llms.txt` patches. Only observed values are filled in. Everything else is a `<...>` placeholder to replace with real values. The toolkit never makes up prices, stock, policies, or identifiers.

- The JSON-LD states your shipping and returns once for the whole store, the way Google documents it for [shipping](https://developers.google.com/search/docs/appearance/structured-data/shipping-policy) and [returns](https://developers.google.com/search/docs/appearance/structured-data/return-policy). It holds no product data, so one paste is right for every product. Terms your pages already state are left out.
- On Shopify, when the product pages lack product data, Shopify's own [`structured_data`](https://shopify.dev/docs/api/liquid/filters/structured_data) filter comes first. It prints each product's own name, price, currency, and stock.
- On other platforms, `patches.where.jsonld` says how to get missing product data back on the page.
- A placeholder that was never filled in does not count as an answer.
- After a feed audit, `patches.jsonld` is still the code for your pages. Fill a gap in the feed in the feed itself.
- On Shopify, the `robots.txt` patch is a complete `robots.txt.liquid` that keeps Shopify's own groups. Each agent named below them gets a group of its own, and a crawler follows its own group instead of the general one.

---

## Development & Contributing

```sh
bun install
bun run typecheck
bun test
npm pack --dry-run
```

See [CONTRIBUTING.md](./CONTRIBUTING.md), [SECURITY.md](./SECURITY.md), [CHANGELOG.md](./CHANGELOG.md), and [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).

Licensed under the [MIT License](./LICENSE).
