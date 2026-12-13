<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — ראו מה סוכני קניות של AI קוראים דרך CLI ו-MCP" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/he)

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
<summary>כל 22 השפות הנתמכות ב-Baskon</summary>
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
  <a href="./README.sv.md">Svenska</a> ·
  <a href="./README.hi.md">हिन्दी</a> ·
  <strong>עברית</strong>
</p>
</details>

</div>

---

<div dir="rtl">

**`@baskon/audit`** היא ערכת בדיקה בקוד פתוח (רישיון MIT, ללא תלויות זמן ריצה) ל-SEO, GEO (חיפוש AI), Commerce JSON-LD ו-Agentic Commerce עבור חנויות מקוונות — למפתחים, סוכנויות, תהליכי CI וסוכני קוד AI. דורש [Bun](https://bun.sh) 1.3 ומעלה.

> [!NOTE]
> **ללא ציון כולל שרירותי.** כל ממצא מדווח סטטוס מפורש (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), אחראי לתיקון (`merchant`, `platform`, `shared`, `unknown`) וראיה מדויקת.

מפורסם ב-npm כ-[`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · כלי הדפדפן ב-[baskon.app/he](https://baskon.app/he).

---

## התחלה מהירה

</div>

```sh
bunx @baskon/audit check https://shop.example --path /products/example
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
```

<div dir="rtl">

---

## מנוע אחד, שלושה ממשקים ו-4 חבילות כללים (21 כללים)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="מנוע פתוח אחד לכלי דפדפן, CLI/CI ושרת MCP לקריאה בלבד" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="ארבע חבילות כללים מודולריות: seo, geo, commerce ו-agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<div dir="rtl">

- **`seo` (7 כללים)**: זמינות HTTP, `<title>` ותיאור meta, canonical/hreflang, noindex, `<h1>`, טקסט HTML גולמי (SSR), מפת אתר XML למוצרים.
- **`geo` (5 כללים)**: בדיקת `robots.txt` מול 12 זחלני AI, `/llms.txt`, `/agents.md`, JSON-LD ישותי ופסקה ניתנת לציטוט. חסימת זחלני אימון היא בחירת הסוחר ולעולם לא מדווחת כ-`gap`.
- **`commerce` (7 כללים)**: `Product` JSON-LD, שדות הצעה, GTIN/MPN, התאמת מחיר מוצג, משלוח, החזרות ועקביות פיד GMC.
- **`agentic` (2 כללים · info)**: נקודות גילוי חדשות `/.well-known/ucp` ו-`/.well-known/mcp` לקריאה בלבד.

---

## GitHub Actions, שרת MCP לקריאה בלבד ובטיחות

דוגמת CI ב-[`examples/github-action.yml`](../../examples/github-action.yml). שרת ה-MCP חושף **8 כלים לקריאה בלבד** (`audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`):

</div>

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

<div dir="rtl">

- **בטיחות**: עד `15` בקשות GET (`>= 2` שניות מרווח), כיבוד `robots.txt`, עצירה מיידית ב-`401`/`403`/`429`/`cf-mitigated`, ללא גישה לעגלה/תשלום/חשבון והגנת SSRF עם הצמדת IP ב-Bun.
- **פיתוח**: `bun install && bun run typecheck && bun test`. ראו [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md) ו-[רישיון MIT](../../LICENSE).

</div>
