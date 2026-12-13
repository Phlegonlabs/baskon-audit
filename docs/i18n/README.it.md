<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — Scopri cosa leggono gli agenti di shopping AI via CLI e MCP" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/it)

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
<summary>Tutte le 22 lingue supportate da Baskon</summary>
<p>
  <strong>Italiano</strong> ·
  <a href="./README.nl.md">Nederlands</a> ·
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

**`@baskon/audit`** è un toolkit open source con licenza MIT e zero dipendenze runtime per controlli SEO, GEO (ricerca AI), Commerce JSON-LD e Agentic Commerce su negozi online. Pensato per sviluppatori, agenzie, CI e agenti AI. Richiede [Bun](https://bun.sh) 1.3+.

> [!NOTE]
> **Nessun punteggio arbitrario.** Ogni risultato riporta uno stato esplicito (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), un responsabile (`merchant`, `platform`, `shared`, `unknown`) e la prova esatta.

Pubblicato su npm come [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Strumenti web su [baskon.app/it](https://baskon.app/it).

---

## Avvio rapido

```sh
bunx @baskon/audit check https://shop.example --path /products/example
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
```

---

## Un motore, tre superfici & 4 pacchetti (21 regole)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="Un unico motore aperto per strumenti browser, CLI/CI e server MCP in sola lettura" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="Quattro pacchetti modulari: seo, geo, commerce e agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

- **`seo` (7 regole)**: raggiungibilità HTTP, `<title>` e meta description, canonical/hreflang, noindex, `<h1>`, testo HTML grezzo (SSR), sitemap XML prodotti.
- **`geo` (5 regole)**: `robots.txt` per 12 crawler AI, `/llms.txt`, `/agents.md`, JSON-LD di entità, risposta citabile. Bloccare crawler di training è scelta del merchant e non è mai un `gap`.
- **`commerce` (7 regole)**: `Product` JSON-LD, campi offerta, GTIN/MPN, allineamento prezzo visibile, spedizione, resi, coerenza feed GMC.
- **`agentic` (2 regole, info)**: `/.well-known/ucp` e `/.well-known/mcp` in sola lettura.

---

## CI, Server MCP in sola lettura, Libreria & Sicurezza

Workflow GitHub Actions in [`examples/github-action.yml`](../../examples/github-action.yml). Server MCP (8 strumenti solo lettura: `audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`):

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

```ts
import { auditHtml, formatMarkdown } from "@baskon/audit";
import { AI_BOTS, AGENTIC_PROTOCOLS, PLATFORMS, RULES } from "@baskon/audit/registry";
```

- **Sicurezza**: massimo `15` GET (`>= 2 s`), rispetta `robots.txt`, si ferma su `401`/`403`/`429`/`cf-mitigated`, non visita mai carrello/checkout/account, difesa SSRF con IP pinning su Bun.
- **Sviluppo**: `bun install && bun run typecheck && bun test`. Vedi [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md) e [MIT License](../../LICENSE).
