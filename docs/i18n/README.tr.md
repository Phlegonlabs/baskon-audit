<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — Yapay zeka alışveriş ajanlarının CLI ve MCP'de mağazanızı nasıl okuduğunu görün" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/tr)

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
<summary>Baskon tarafından desteklenen 22 dilin tamamı</summary>
<p>
  <a href="./README.it.md">Italiano</a> ·
  <a href="./README.nl.md">Nederlands</a> ·
  <a href="./README.vi.md">Tiếng Việt</a> ·
  <a href="./README.pl.md">Polski</a> ·
  <strong>Türkçe</strong> ·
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

**`@baskon/audit`**, geliştiriciler, ajanslar, CI süreçleri ve AI ajanları için MIT lisanslı, çalışma zamanı bağımlılığı sıfır olan açık kaynaklı SEO, GEO (AI arama), Commerce JSON-LD ve Agentic Commerce denetim aracıdır. [Bun](https://bun.sh) 1.3+ gerektirir.

> [!NOTE]
> **Keyfi bir genel puan yok.** Her bulgu açık bir durum (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), düzeltme sorumlusu (`merchant`, `platform`, `shared`, `unknown`) ve kesin kanıt sunar.

npm üzerinde [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Web araçları: [baskon.app/tr](https://baskon.app/tr).

---

## Hızlı Başlangıç

```sh
bunx @baskon/audit check https://shop.example --path /products/example
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
```

---

## Tek Motor, Üç Yüzey ve 4 Kural Paketi (21 Kural)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="Tarayıcı araçları, CLI/CI ve salt okunur MCP sunucusu için tek açık motor" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="Dört modüler kural paketi: seo, geo, commerce ve agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

- **`seo` (7 kural)**: HTTP erişilebilirliği, `<title>` ve meta açıklaması, canonical/hreflang, noindex, `<h1>`, ham HTML metni (SSR), XML site haritasında ürün URL'leri.
- **`geo` (5 kural)**: 12 AI botu için `robots.txt`, `/llms.txt`, `/agents.md`, varlık JSON-LD, alıntılanabilir yanıt. Eğitim botlarını engellemek mağaza tercihidir ve asla `gap` olarak raporlanmaz.
- **`commerce` (7 kural)**: `Product` JSON-LD, teklif alanları, GTIN/MPN, görünen fiyat uyumu, kargo, iade politikası, GMC akış tutarlılığı.
- **`agentic` (2 kural, info)**: `/.well-known/ucp` ve salt okunur `/.well-known/mcp`.

---

## CI, Salt Okunur MCP Sunucusu ve Güvenlik

GitHub Actions örneği: [`examples/github-action.yml`](../../examples/github-action.yml). MCP sunucusu **8 salt okunur araç** sunar (`audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`):

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

- **Güvenlik**: en fazla `15` GET (`>= 2 sn` aralık), `robots.txt` uyumu, `401`/`403`/`429`/`cf-mitigated` durumunda anında durma, sepet/ödeme/hesap yollarına asla dokunmama ve Bun üzerinde IP sabitlemeli SSRF koruması.
- **Geliştirme**: `bun install && bun run typecheck && bun test`. Bkz. [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md) ve [MIT Lisansı](../../LICENSE).
