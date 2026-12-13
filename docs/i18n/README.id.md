<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — Lihat apa yang dibaca agen belanja AI melalui CLI dan MCP" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/id)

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
<summary>Semua 22 bahasa yang didukung Baskon</summary>
<p>
  <a href="./README.it.md">Italiano</a> ·
  <a href="./README.nl.md">Nederlands</a> ·
  <a href="./README.vi.md">Tiếng Việt</a> ·
  <a href="./README.pl.md">Polski</a> ·
  <a href="./README.tr.md">Türkçe</a> ·
  <a href="./README.ru.md">Русский</a> ·
  <strong>Bahasa Indonesia</strong> ·
  <a href="./README.th.md">ไทย</a> ·
  <a href="./README.ms.md">Bahasa Melayu</a> ·
  <a href="./README.sv.md">Svenska</a> ·
  <a href="./README.hi.md">हिन्दी</a> ·
  <a href="./README.he.md">עברית</a>
</p>
</details>

</div>

---

**`@baskon/audit`** adalah toolkit audit open-source berlisensi MIT tanpa dependensi runtime untuk SEO, GEO (pencarian AI), Commerce JSON-LD, dan Agentic Commerce toko online — untuk developer, agensi, CI, dan agen AI. Membutuhkan [Bun](https://bun.sh) 1.3+.

> [!NOTE]
> **Tanpa skor total sembarangan.** Setiap temuan menyertakan status eksplisit (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), penanggung jawab perbaikan (`merchant`, `platform`, `shared`, `unknown`), dan bukti akurat.

Tersedia di npm sebagai [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Alat web di [baskon.app/id](https://baskon.app/id).

---

## Mulai Cepat

```sh
bunx @baskon/audit check https://shop.example --path /products/example
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
```

---

## Satu Mesin, Tiga Antarmuka & 4 Paket Aturan (21 Aturan)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="Satu mesin terbuka untuk alat browser, CLI/CI, dan server MCP hanya-baca" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="Empat paket aturan modular: seo, geo, commerce, dan agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

- **`seo` (7 aturan)**: keterjangkauan HTTP, `<title>` & meta description, canonical/hreflang, noindex, `<h1>`, teks HTML mentah (SSR), URL produk di XML sitemap.
- **`geo` (5 aturan)**: `robots.txt` untuk 12 crawler AI, `/llms.txt`, `/agents.md`, JSON-LD entitas, paragraf jawaban yang dapat dikutip. Memblokir crawler pelatihan adalah pilihan toko dan tidak pernah dilaporkan sebagai `gap`.
- **`commerce` (7 aturan)**: `Product` JSON-LD, kolom penawaran, GTIN/MPN, kesesuaian harga terlihat, pengiriman, kebijakan pengembalian, konsistensi feed GMC.
- **`agentic` (2 aturan, info)**: `/.well-known/ucp` dan `/.well-known/mcp` hanya-baca.

---

## CI, Server MCP Hanya-Baca & Keamanan

Contoh GitHub Actions tersedia di [`examples/github-action.yml`](../../examples/github-action.yml). Server MCP menyediakan **8 alat hanya-baca** (`audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`):

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

- **Keamanan**: maks. `15` GET (jeda `>= 2 dtk`), menghormati `robots.txt`, berhenti langsung pada `401`/`403`/`429`/`cf-mitigated`, tidak pernah mengakses keranjang/checkout/akun, serta pertahanan SSRF dengan IP pinning di Bun.
- **Pengembangan**: `bun install && bun run typecheck && bun test`. Lihat [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md), dan [Lisensi MIT](../../LICENSE).
