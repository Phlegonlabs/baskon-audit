<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — Sprawdź, co czytają agenci zakupowi AI w CLI i MCP" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/pl)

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
<summary>Wszystkie 22 języki obsługiwane przez Baskon</summary>
<p>
  <a href="./README.it.md">Italiano</a> ·
  <a href="./README.nl.md">Nederlands</a> ·
  <a href="./README.vi.md">Tiếng Việt</a> ·
  <strong>Polski</strong> ·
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

**`@baskon/audit`** to otwartoźródłowy zestaw audytowy (licencja MIT, zero zależności uruchomieniowych) dla SEO, GEO (wyszukiwania AI), Commerce JSON-LD i Agentic Commerce w sklepach internetowych — dla programistów, agencji, CI i agentów AI. Wymaga [Bun](https://bun.sh) 1.3+.

> [!NOTE]
> **Bez arbitralnej oceny ogólnej.** Każdy wynik podaje wyraźny status (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), osobę odpowiedzialną (`merchant`, `platform`, `shared`, `unknown`) oraz dokładny dowód.

Opublikowano na npm jako [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Narzędzia webowe na [baskon.app/pl](https://baskon.app/pl).

---

## Szybki start

```sh
bunx @baskon/audit check https://shop.example --path /products/example
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
```

---

## Jeden silnik, trzy interfejsy i 4 pakiety reguł (21 reguł)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="Jeden otwarty silnik dla narzędzi w przeglądarce, CLI/CI oraz serwera MCP tylko do odczytu" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="Cztery modułowe pakiety reguł: seo, geo, commerce i agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

- **`seo` (7 reguł)**: dostępność HTTP, `<title>` i meta description, canonical/hreflang, noindex, `<h1>`, tekst w surowym HTML (SSR), adresy produktów w mapie XML.
- **`geo` (5 reguł)**: `robots.txt` dla 12 botów AI, `/llms.txt`, `/agents.md`, encje JSON-LD, cytowalna odpowiedź. Blokowanie botów treningowych jest decyzją sklepu i nigdy nie jest `gap`.
- **`commerce` (7 reguł)**: `Product` JSON-LD, pola oferty, GTIN/MPN, zgodność widocznej ceny, wysyłka, zwroty, spójność pliku GMC.
- **`agentic` (2 reguły, info)**: `/.well-known/ucp` oraz `/.well-known/mcp` tylko do odczytu.

---

## CI, Serwer MCP tylko do odczytu i Bezpieczeństwo

Przykład GitHub Actions: [`examples/github-action.yml`](../../examples/github-action.yml). Serwer MCP udostępnia **8 narzędzi tylko do odczytu** (`audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`):

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

- **Bezpieczeństwo**: maks. `15` żądań GET (odstęp `>= 2 s`), poszanowanie `robots.txt`, natychmiastowe zatrzymanie przy `401`/`403`/`429`/`cf-mitigated`, brak dostępu do koszyka/kasy/konta oraz ochrona SSRF z przypięciem IP w Bun.
- **Rozwój**: `bun install && bun run typecheck && bun test`. Zobacz [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md) i [Licencję MIT](../../LICENSE).
