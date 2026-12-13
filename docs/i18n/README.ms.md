<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — Lihat apa yang dibaca ejen beli-belah AI melalui CLI dan MCP" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/ms)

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
<summary>Kesemua 22 bahasa disokong oleh Baskon</summary>
<p>
  <a href="./README.it.md">Italiano</a> ·
  <a href="./README.nl.md">Nederlands</a> ·
  <a href="./README.vi.md">Tiếng Việt</a> ·
  <a href="./README.pl.md">Polski</a> ·
  <a href="./README.tr.md">Türkçe</a> ·
  <a href="./README.ru.md">Русский</a> ·
  <a href="./README.id.md">Bahasa Indonesia</a> ·
  <a href="./README.th.md">ไทย</a> ·
  <strong>Bahasa Melayu</strong> ·
  <a href="./README.sv.md">Svenska</a> ·
  <a href="./README.hi.md">हिन्दी</a> ·
  <a href="./README.he.md">עברית</a>
</p>
</details>

</div>

---

**`@baskon/audit`** ialah kit audit sumber terbuka berlesen MIT tanpa kebergantungan runtime untuk SEO, GEO (carian AI), Commerce JSON-LD, dan Agentic Commerce kedai dalam talian — untuk pembangun, agensi, CI, dan ejen AI. Memerlukan [Bun](https://bun.sh) 1.3+.

> [!NOTE]
> **Tiada skor keseluruhan sembarangan.** Setiap dapatan melaporkan status jelas (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), pemilik pembetulan (`merchant`, `platform`, `shared`, `unknown`), dan bukti tepat.

Diterbitkan di npm sebagai [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Alat web di [baskon.app/ms](https://baskon.app/ms).

---

## Mula Pantas

```sh
bunx @baskon/audit check https://shop.example --path /products/example
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
```

---

## Satu Enjin, Tiga Antara Muka & 4 Pek Peraturan (21 Peraturan)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="Satu enjin terbuka untuk alat pelayar, CLI/CI dan pelayan MCP baca-sahaja" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="Empat pek peraturan modular: seo, geo, commerce dan agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

- **`seo` (7 peraturan)**: capaian HTTP, `<title>` & meta description, canonical/hreflang, noindex, `<h1>`, teks HTML mentah (SSR), URL produk dalam sitemap XML.
- **`geo` (5 peraturan)**: `robots.txt` bagi 12 perangkak AI, `/llms.txt`, `/agents.md`, JSON-LD entiti, perenggan jawapan boleh petik. Menyekat bot latihan ialah pilihan peniaga dan tidak dilaporkan sebagai `gap`.
- **`commerce` (7 peraturan)**: `Product` JSON-LD, medan tawaran, GTIN/MPN, keselarasan harga dipaparkan, penghantaran, polisi pemulangan, konsistensi suapan GMC.
- **`agentic` (2 peraturan, info)**: `/.well-known/ucp` dan `/.well-known/mcp` baca-sahaja.

---

## CI, Pelayan MCP Baca-Sahaja & Keselamatan

Contoh GitHub Actions di [`examples/github-action.yml`](../../examples/github-action.yml). Pelayan MCP menyediakan **8 alat baca-sahaja** (`audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`):

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

- **Keselamatan**: maksimum `15` GET (selang `>= 2 saat`), mematuhi `robots.txt`, berhenti serta-merta pada `401`/`403`/`429`/`cf-mitigated`, tidak pernah menyentuh troli/pembayaran/akaun, dan pertahanan SSRF dengan penguncian IP di Bun.
- **Pembangunan**: `bun install && bun run typecheck && bun test`. Lihat [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md), dan [Lesen MIT](../../LICENSE).
