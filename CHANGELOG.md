# Changelog

All notable changes to `@baskon/audit` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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
