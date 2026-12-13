<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — Xem cách tác nhân mua sắm AI đọc cửa hàng của bạn qua CLI và MCP" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/vi)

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
<summary>Tất cả 22 ngôn ngữ được Baskon hỗ trợ</summary>
<p>
  <a href="./README.it.md">Italiano</a> ·
  <a href="./README.nl.md">Nederlands</a> ·
  <strong>Tiếng Việt</strong> ·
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

**`@baskon/audit`** là bộ công cụ kiểm tra mã nguồn mở (giấy phép MIT, không phụ thuộc runtime) cho SEO, GEO (tìm kiếm AI), Commerce JSON-LD và Agentic Commerce trên cửa hàng trực tuyến — dành cho lập trình viên, agency, CI và AI agent. Yêu cầu [Bun](https://bun.sh) 1.3+.

> [!NOTE]
> **Không có điểm số tổng quát tùy tiện.** Mỗi kết quả nêu rõ trạng thái (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), bên phụ trách sửa (`merchant`, `platform`, `shared`, `unknown`) và bằng chứng cụ thể.

Phát hành trên npm: [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Công cụ trình duyệt tại [baskon.app/vi](https://baskon.app/vi).

---

## Bắt đầu nhanh

```sh
bunx @baskon/audit check https://shop.example --path /products/example
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
```

---

## Một lõi, ba giao diện & 4 gói quy tắc (21 quy tắc)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="Một lõi mã nguồn mở cho công cụ trình duyệt, CLI/CI và máy chủ MCP chỉ đọc" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="Bốn gói quy tắc mô-đun: seo, geo, commerce và agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

- **`seo` (7 quy tắc)**: khả năng truy cập HTTP, `<title>` & meta description, canonical/hreflang, noindex, `<h1>`, văn bản trong HTML thô (SSR), URL sản phẩm trong XML sitemap.
- **`geo` (5 quy tắc)**: `robots.txt` với 12 trình thu thập AI, `/llms.txt`, `/agents.md`, JSON-LD thực thể, đoạn trả lời có thể trích dẫn. Chặn bot huấn luyện là quyền của cửa hàng và không bao giờ báo lỗi `gap`.
- **`commerce` (7 quy tắc)**: `Product` JSON-LD, trường ưu đãi, GTIN/MPN, khớp giá hiển thị, vận chuyển, đổi trả, nhất quán GMC feed.
- **`agentic` (2 quy tắc, info)**: `/.well-known/ucp` và `/.well-known/mcp` chỉ đọc.

---

## CI, Máy chủ MCP chỉ đọc & An toàn

Xem quy trình GitHub Actions tại [`examples/github-action.yml`](../../examples/github-action.yml). Máy chủ MCP cung cấp **8 công cụ chỉ đọc** (`audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`):

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

- **An toàn**: tối đa `15` yêu cầu GET (cách nhau `>= 2 s`), tuân thủ `robots.txt`, dừng ngay khi gặp `401`/`403`/`429`/`cf-mitigated`, không bao giờ truy cập giỏ hàng/thanh toán/tài khoản, chống SSRF có ghim IP trên Bun.
- **Phát triển**: `bun install && bun run typecheck && bun test`. Xem [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md) và [Giấy phép MIT](../../LICENSE).
