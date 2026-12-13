<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — Se vad AI-shoppingagenter läser via CLI och MCP" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/sv)

<p>
  <a href="../../README.md">English</a> ·
  <a href="./README.zh-Hant.md">繁體中文</a> ·
  <a href="./README.zh-Hans.md">简体中文</a> ·
  <a href="./README.ja.md">日本語</a> ·
  <a href="./README.ko.md">한국어</a> ·
  <a href="./README.es.md">Español</a> ·
  <a href="./README.de.md">Deutsch</a> ·
  <a href="./README.fr.md">Français</a> ·
  <a href="./README.pt-BR.md">Português (BR)</a> ·
  <a href="./README.ar.md">العربية</a>
</p>

<details>
<summary>Alla 22 språk som stöds av Baskon</summary>
<p>
  <a href="./README.it.md">Italiano</a> ·
  <a href="./README.nl.md">Nederlands</a> ·
  <a href="./README.vi.md">Tiếng Việt</a> ·
  <a href="./README.pl.md">Polski</a> ·
  <a href="./README.tr.md">Türkçe</a> ·
  <a href="./README.ru.md">Русский</a> ·
  <a href="./README.id.md">Bahasa Indonesia</a> ·
  <a href="./README.th.md">ไทย</a> ·
  <a href="./README.ms.md">Bahasa Melayu</a> ·
  <strong>Svenska</strong> ·
  <a href="./README.hi.md">हिन्दी</a> ·
  <a href="./README.he.md">עברית</a>
</p>
</details>

</div>

---

**`@baskon/audit`** är ett verktyg med öppen källkod (MIT-licens, noll körtidsberoenden) för SEO, GEO (AI-sök), Commerce JSON-LD och Agentic Commerce i e-handelsbutiker — för utvecklare, byråer, CI och AI-agenter. Kräver [Bun](https://bun.sh) 1.3+.

> [!NOTE]
> **Ingen godtycklig totalpoäng.** Varje fynd anger tydlig status (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), ansvarig part (`merchant`, `platform`, `shared`, `unknown`) och exakt bevis.

Publicerad på npm som [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Webbverktyg på [baskon.app/sv](https://baskon.app/sv).

---

## Snabbstart

```sh
bunx @baskon/audit check https://shop.example --path /products/example
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
```

---

## En motor, tre ytor och 4 regelpaket (21 regler)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="En öppen motor för webbläsarverktyg, CLI/CI och skrivskyddad MCP-server" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="Fyra modulära regelpaket: seo, geo, commerce och agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

- **`seo` (7 regler)**: HTTP-tillgänglighet, `<title>` & meta description, canonical/hreflang, noindex, `<h1>`, rå HTML-text (SSR), produkt-URL:er i XML-sitemap.
- **`geo` (5 regler)**: `robots.txt` mot 12 AI-crawlers, `/llms.txt`, `/agents.md`, entitet JSON-LD, citerbart svar. Att blockera träningscrawlers är handlarens val och rapporteras aldrig som `gap`.
- **`commerce` (7 regler)**: `Product` JSON-LD, erbjudandefält, GTIN/MPN, synlig prisöverensstämmelse, frakt, returpolicy, GMC-flödeskonsistens.
- **`agentic` (2 regler, info)**: `/.well-known/ucp` och skrivskyddad `/.well-known/mcp`.

---

## CI, Skrivskyddad MCP-server och Säkerhet

GitHub Actions-exempel i [`examples/github-action.yml`](../../examples/github-action.yml). MCP-servern har **8 skrivskyddade verktyg** (`audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`):

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

- **Säkerhet**: högst `15` GET (`>= 2 s` mellanrum), respekterar `robots.txt`, stannar direkt vid `401`/`403`/`429`/`cf-mitigated`, rör aldrig varukorg/kassa/konto och har SSRF-skydd med IP-pinning i Bun.
- **Utveckling**: `bun install && bun run typecheck && bun test`. Se [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md) och [MIT-licensen](../../LICENSE).
