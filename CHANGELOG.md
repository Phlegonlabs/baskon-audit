# Changelog

All notable changes to `@baskon/audit` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0] - 2026-12-22

0.1.5 could give you a patch that puts one product's data on every product page, and could call a right price wrong. This version fixes both.

**If you pasted the JSON-LD patch of 0.1.5:** that block holds one product's name, price and stock. In a file that all products share, such as Shopify's `sections/main-product.liquid`, it states that one product on every product page. Duplicate the theme, take that block out, and run the audit again.

### Fixed
- The JSON-LD patch states your shipping and returns once for the whole store. It asks only for what your pages don't state yet, and it holds no product data. On Shopify, when product data is missing, Shopify's own `{{ product | structured_data }}` comes first.
- `€19,99`, `1.299,00 €`, `1 299,00` and `1'299.00` are read as what they say, on pages and in feeds. A price that can be read two ways is `unknown`, never wrong.
- The variant a page shows is the one that is read, not always the first. Price ranges, and prices in a `priceSpecification` list as WooCommerce prints them, are read too.
- Shipping and return terms count when a store states them once for everything it sells, with `hasShippingService` and `hasMerchantReturnPolicy`.
- A `<...>` blank that was never filled in doesn't count as an answer. Every line that tells you to save, upload or send a patch names its blanks first.
- The llms.txt that Shopify writes for every store passes. A summary line is recommended, not required, and Markdown sent as `text/html`, the only way BigCommerce has, counts.
- The menu entries named for llms.txt, robots.txt and code are the ones each platform has today. For Shopify's robots.txt, the patch also says what to do when there is no `robots.txt.liquid` yet.
- Text from an audited page can't add a Markdown link or a template tag to the llms.txt patch, and currencies in it are ISO codes (`CNY`, not `RMB`).

### Changed
- `buildJsonLdPatch()` returns the store's terms, not a `Product` block. On Shopify it holds Liquid, so it becomes valid JSON once the theme prints it. When the store already states both, it returns an HTML comment that says so.
- `commerce.shipping_details` and `commerce.return_policy` look at every product page that was read. One that states nothing is a gap, so `--fail-on gap` can fail where it passed before. In `evidence.observed` they say "product page(s)" where they said "product(s)".
- `commerce.price_alignment` is `gap` less often and `unknown` more often.
- `llmsProblems()` no longer lists a missing summary, so `geo.llms_txt` can go from `gap` to `pass`.
- After a feed audit the fixes say what to change in the feed, and the Markdown report holds no JSON-LD to paste. The only brand in a feed is no longer taken for the store's name.

### Added
- Optional `stated` and `productData` in `PatchInput`. On each platform, `editLocations.productData`.
- Optional `feedFix` on a rule, and `fixFor(rule, mode)`, which returns it after a feed audit and `fix` otherwise.

### Known limit
- `19,99 EUR` in a feed is read as 19.99 without a warning, although Google asks for a point: `19.99 EUR`.

## [0.1.5] - 2026-12-21

### Fixed
- Preserve genuine visible product prices next to adjacent shipping, coupon, or variant-color labels (`Price $24 Free shipping`, `Price $24 + Free shipping`, `Price $29 Off White. Was $24`, `Cedar Mug $29 Coupon code: SAVE10`, `Cedar Mug Plus $24 Coupon available`, `8折 HK$249 免運費`).
- Normalize dual-currency promo contexts (e.g., `Free shipping on orders of $50 USD`, `Save $5 USD`, `$10 USD off`) and explicit coupon/instant discount phrases (`$10 coupon applied`, `Use $10 coupon at checkout`, `Instant $10 discount available`, `plus $10 coupon`).
- Mark truncated visible-price scans (400-match or 40-price cap) as `unknown` instead of reporting false `mismatch` gaps.

## [0.1.4] - 2026-12-21

### Fixed
- Avoid false-positive `commerce.price_alignment` mismatches when raw HTML contains shipping thresholds (e.g., `滿$250免運費`, `Free shipping over $50`), discount callouts (`現折$30`, `Save $5`, `$10 off`), or multi-pack promo copy (`12盒/$199`) alongside or instead of the visible product price.

### Added
- Automated npm OIDC Trusted Publishing workflow (`.github/workflows/release.yml`).

## [0.1.3] - 2026-12-15

### Added
- Explicit `baskon.app` free non-storefront workbench links (AI robots.txt Tester, llms.txt Validator & Generator, Shopify MCP Readiness Guide) and authoritative `BaskonBot/1.0` crawler identity documentation links in `README.md`.
- Adaptive light/dark SVG visuals (`assets/banner-*.svg`, `assets/surfaces-*.svg`, `assets/packs-*.svg`) and GitHub social preview (`assets/social-preview.png`).
- Multilingual documentation in all 22 Baskon languages under `docs/i18n/` (including RTL layouts for Arabic and Hebrew).
- GitHub community files: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `CHANGELOG.md`, structured issue forms, and pull request template.

## [0.1.2] - 2026-12-13

### Added
- Initial public GitHub release of `Phlegonlabs/baskon-audit` synced with `@baskon/audit@0.1.2` on npm.
- Repository metadata (`repository`, `homepage`, `bugs`), `SECURITY.md`, and GitHub Actions verification CI.
- 21 modular rules across `seo`, `geo`, `commerce`, and `agentic` packs, 12 AI crawler definitions, and 9-platform ownership registry.
- Strictly read-only 8-tool MCP stdio server (`audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`) with SSRF IP pinning and politeness caps.
