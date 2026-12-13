<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — Zie wat AI-winkelagenten lezen via CLI en MCP" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/nl)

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
<summary>Alle 22 door Baskon ondersteunde talen</summary>
<p>
  <a href="./README.it.md">Italiano</a> ·
  <strong>Nederlands</strong> ·
  <a href="./README.vi.md">Tiếng Việt</a> ·
  <a href="./README.pl.md">Polski</a> ·
  <a href="./README.tr.md">Türkçe</a> ·
  <a href="./README.ru.md">Русский</a> ·
  <a href="./README.id.md">Bahasa Indonesia</a> ·
  <a href="./README.th.md">ไทย</a> ·
  <a href="./README.ms.md">Bahasa Melayu</a> ·
  <a href="./README.sv.md">Svenska</a> ·
  <a href="./README.hi.md">हिन्दी</a> ·
  <a href="./README.he.md">עברית</a>
</p>
</details>

</div>

---

**`@baskon/audit`** is een open-source audittolkit (MIT-licentie, nul runtime-afhankelijkheden) voor SEO, GEO (AI-zoeken), Commerce JSON-LD en Agentic Commerce voor webshops. Ontworpen voor ontwikkelaars, bureaus, CI-pipelines en AI-agents. Vereist [Bun](https://bun.sh) 1.3+.

> [!NOTE]
> **Geen willekeurige totaalscore.** Elke bevinding geeft een duidelijke status (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), eigenaar (`merchant`, `platform`, `shared`, `unknown`) en concreet bewijs.

Gepubliceerd op npm als [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Webtools op [baskon.app/nl](https://baskon.app/nl).

---

## Snel aan de slag

```sh
bunx @baskon/audit check https://shop.example --path /products/example
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
```

---

## Eén engine, drie oppervlakken & 4 pakketten (21 regels)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="Eén open engine voor browsertools, CLI/CI en alleen-lezen MCP-server" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="Vier modulaire regelpakketten: seo, geo, commerce en agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

- **`seo` (7 regels)**: HTTP-bereikbaarheid, `<title>` & meta description, canonical/hreflang, noindex, `<h1>`, ruwe HTML-tekst (SSR), XML-sitemap product-URL's.
- **`geo` (5 regels)**: `robots.txt` voor 12 AI-crawlers, `/llms.txt`, `/agents.md`, entiteit JSON-LD, citeerbaar antwoord. Het blokkeren van trainingscrawlers is eigen keuze en nooit een `gap`.
- **`commerce` (7 regels)**: `Product` JSON-LD, aanbiedingsvelden, GTIN/MPN, zichtbare prijsafstemming, verzending, retourbeleid, GMC-feedconsistentie.
- **`agentic` (2 regels, info)**: `/.well-known/ucp` en alleen-lezen `/.well-known/mcp`.

---

## CI, Alleen-lezen MCP-server, Bibliotheek & Veiligheid

GitHub Actions-voorbeeld in [`examples/github-action.yml`](../../examples/github-action.yml). MCP-server met 8 alleen-lezen tools (`audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`):

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

```ts
import { auditHtml, formatMarkdown } from "@baskon/audit";
import { AI_BOTS, AGENTIC_PROTOCOLS, PLATFORMS, RULES } from "@baskon/audit/registry";
```

- **Veiligheid**: max. `15` GET-verzoeken (`>= 2 s`), respecteert `robots.txt`, stopt direct bij `401`/`403`/`429`/`cf-mitigated`, raakt nooit winkelwagen/checkout/account aan, SSRF-bescherming met IP-pinning in Bun.
- **Ontwikkeling**: `bun install && bun run typecheck && bun test`. Zie [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md) en [MIT-licentie](../../LICENSE).
