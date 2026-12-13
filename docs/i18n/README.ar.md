<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — تعرّف على ما يقرأه وكلاء التسوق بالذكاء الاصطناعي عبر CLI وMCP" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/ar)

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
  <strong>العربية</strong>
</p>

<details>
<summary>جميع اللغات الـ 22 التي تدعمها Baskon</summary>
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
  <a href="./README.he.md">עברית</a>
</p>
</details>

</div>

---

<div dir="rtl">

**`@baskon/audit`** هي حزمة تدقيق مفتوحة المصدر برخصة MIT وبدون أي تبعيات تشغيل، مخصصة لفحص SEO وGEO (البحث بالذكاء الاصطناعي) وبيانات Commerce JSON-LD وAgentic Commerce للمتاجر الإلكترونية — للمطورين والوكالات وخطوط CI ووكلاء البرمجة بالذكاء الاصطناعي. تتطلب [Bun](https://bun.sh) الإصدار 1.3 أو أحدث.

> [!NOTE]
> **لا توجد درجة تقييم عشوائية.** كل نتيجة توضّح الحالة (`pass`، `gap`، `unknown`، `blocked`، `unreachable`، `not_applicable`) والجهة المسؤولة عن الإصلاح (`merchant`، `platform`، `shared`، `unknown`) والدليل الدقيق.

منشورة على npm باسم [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · أدوات الويب والأدلة على [baskon.app/ar](https://baskon.app/ar).

---

## البدء السريع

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

## محرك واحد، ثلاث واجهات، و4 حزم قواعد (21 قاعدة)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="محرك مفتوح واحد لأدوات المتصفح وCLI وCI وخادم MCP للقراءة فقط" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="أربع حزم قواعد معيارية: seo وgeo وcommerce وagentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<div dir="rtl">

- **`seo` (7 قواعد)**: إمكانية الوصول عبر HTTPS، وسوم `<title>` وmeta description، وcanonical وhreflang، وnoindex، و`<h1>`، والنص في HTML الخام (SSR)، وخريطة الموقع XML للمنتجات.
- **`geo` (5 قواعد)**: فحص `robots.txt` أمام 12 زاحف ذكاء اصطناعي، و`/llms.txt`، و`/agents.md`، وبيانات الكيان JSON-LD، وفقرة إجابة قابلة للاقتباس. حظر زواحف التدريب قرار للتاجر ولا يُعدّ فجوة (`gap`).
- **`commerce` (7 قواعد)**: بيانات `Product` JSON-LD، وحقول العرض، والمعرّفات (GTIN/MPN)، وتطابق السعر الظاهر، وتفاصيل الشحن، وسياسة الإرجاع، وتطابق خلاصة GMC.
- **`agentic` (قاعدتان · info)**: نقاط الاكتشاف الناشئة `/.well-known/ucp` و`/.well-known/mcp` للقراءة فقط (لا تستدعي أي أدوات).

---

## خادم MCP للقراءة فقط وGitHub Actions والأمان

راجع [`examples/github-action.yml`](../../examples/github-action.yml) لتكامل CI ورفع تقارير SARIF 2.1.0. يوفر خادم MCP **8 أدوات للقراءة فقط** (`audit_url`، `audit_html`، `audit_robots`، `audit_llms_txt`، `audit_feed`، `compare_offers`، `list_rules`، `get_registry`) تقبل المحتوى فقط دون مسارات ملفات محلية ودون أي كتابة:

</div>

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

```json
{
  "mcpServers": {
    "baskon-audit": { "command": "bunx", "args": ["@baskon/audit@0.1.2", "mcp"] }
  }
}
```

<div dir="rtl">

- **حدود السلامة**: بحد أقصى `15` طلب GET (بفاصل `>= 2` ثانية)، مع احترام `robots.txt` والتوقف الفوري عند `401`/`403`/`429`/`cf-mitigated`، وعدم زيارة مسارات السلة أو الدفع أو الحساب مطلقاً، مع حماية SSRF وتثبيت عنوان IP على Bun.
- **التطوير**: `bun install && bun run typecheck && bun test`. راجع [CONTRIBUTING.md](../../CONTRIBUTING.md) و[SECURITY.md](../../SECURITY.md) و[رخصة MIT](../../LICENSE).

</div>
