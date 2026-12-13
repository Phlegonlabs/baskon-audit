<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — ตรวจสอบสิ่งที่เอเจนต์ช้อปปิ้ง AI อ่านได้ผ่าน CLI และ MCP" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/th)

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
<summary>ภาษาทั้งหมด 22 ภาษาที่ Baskon รองรับ</summary>
<p>
  <a href="./README.it.md">Italiano</a> ·
  <a href="./README.nl.md">Nederlands</a> ·
  <a href="./README.vi.md">Tiếng Việt</a> ·
  <a href="./README.pl.md">Polski</a> ·
  <a href="./README.tr.md">Türkçe</a> ·
  <a href="./README.ru.md">Русский</a> ·
  <a href="./README.id.md">Bahasa Indonesia</a> ·
  <strong>ไทย</strong> ·
  <a href="./README.ms.md">Bahasa Melayu</a> ·
  <a href="./README.sv.md">Svenska</a> ·
  <a href="./README.hi.md">हिन्दी</a> ·
  <a href="./README.he.md">עברית</a>
</p>
</details>

</div>

---

**`@baskon/audit`** คือชุดเครื่องมือตรวจสอบร้านค้าออนไลน์แบบโอเพนซอร์ส (สัญญาอนุญาต MIT, ไม่มี runtime dependencies) ครอบคลุม SEO, GEO (การค้นหาด้วย AI), Commerce JSON-LD และ Agentic Commerce สำหรับนักพัฒนา เอเจนซี CI และ AI agent ต้องใช้ [Bun](https://bun.sh) 1.3 ขึ้นไป

> [!NOTE]
> **ไม่มีคะแนนรวมแบบเดาเอาเอง** ทุกรายการระบุสถานะชัดเจน (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`) ผู้รับผิดชอบการแก้ไข (`merchant`, `platform`, `shared`, `unknown`) และหลักฐานที่ใช้ตัดสิน

เผยแพร่บน npm ในชื่อ [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · เครื่องมือบนเว็บที่ [baskon.app/th](https://baskon.app/th)

---

## เริ่มต้นใช้งานอย่างรวดเร็ว

```sh
bunx @baskon/audit check https://shop.example --path /products/example
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
```

---

## หนึ่งเอนจิน สามช่องทาง และ 4 ชุดกฎ (21 กฎ)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="หนึ่งเอนจินโอเพนซอร์สสำหรับเครื่องมือเว็บ CLI/CI และเซิร์ฟเวอร์ MCP แบบอ่านอย่างเดียว" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="4 ชุดกฎแบบโมดูลาร์: seo, geo, commerce และ agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

- **`seo` (7 กฎ)**: การเข้าถึงผ่าน HTTP, `<title>` และ meta description, canonical/hreflang, noindex, `<h1>`, ข้อความใน HTML ดิบ (SSR), URL สินค้าใน XML sitemap
- **`geo` (5 กฎ)**: `robots.txt` สำหรับ AI crawler 12 ตัว, `/llms.txt`, `/agents.md`, entity JSON-LD และย่อหน้าที่อ้างอิงได้ การบล็อก crawler ฝึกโมเดลเป็นสิทธิ์ของร้านค้าและไม่ถือเป็น `gap`
- **`commerce` (7 กฎ)**: `Product` JSON-LD, ฟิลด์ราคาและสกุลเงิน, GTIN/MPN, ความสอดคล้องของราคาที่แสดง, การจัดส่ง, นโยบายคืนสินค้า และความสอดคล้องของ GMC feed
- **`agentic` (2 กฎ, info)**: `/.well-known/ucp` และ `/.well-known/mcp` แบบอ่านอย่างเดียว

---

## CI, เซิร์ฟเวอร์ MCP แบบอ่านอย่างเดียว และความปลอดภัย

ดูตัวอย่าง GitHub Actions ที่ [`examples/github-action.yml`](../../examples/github-action.yml) เซิร์ฟเวอร์ MCP มี **8 เครื่องมือแบบอ่านอย่างเดียว** (`audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`):

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

- **ความปลอดภัย**: สูงสุด `15` GET (ห่างกันอย่างน้อย `2` วินาที) เคารพ `robots.txt` หยุดทันทีเมื่อพบ `401`/`403`/`429`/`cf-mitigated` ไม่แตะตะกร้า/ชำระเงิน/บัญชี และป้องกัน SSRF พร้อม IP pinning บน Bun
- **การพัฒนา**: `bun install && bun run typecheck && bun test` ดู [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md) และ [สัญญาอนุญาต MIT](../../LICENSE)
