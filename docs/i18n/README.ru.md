<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — Узнайте, как ИИ-агенты покупок читают ваш магазин через CLI и MCP" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/ru)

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
<summary>Все 22 языка, поддерживаемые Baskon</summary>
<p>
  <a href="./README.it.md">Italiano</a> ·
  <a href="./README.nl.md">Nederlands</a> ·
  <a href="./README.vi.md">Tiếng Việt</a> ·
  <a href="./README.pl.md">Polski</a> ·
  <a href="./README.tr.md">Türkçe</a> ·
  <strong>Русский</strong> ·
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

**`@baskon/audit`** — открытый инструментарий аудита (лицензия MIT, ноль зависимостей в рантайме) для проверки SEO, GEO (ИИ-поиска), Commerce JSON-LD и Agentic Commerce в интернет-магазинах — для разработчиков, агентств, CI и ИИ-агентов. Требуется [Bun](https://bun.sh) 1.3+.

> [!NOTE]
> **Без произвольного общего балла.** Каждый результат содержит явный статус (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), ответственного за исправление (`merchant`, `platform`, `shared`, `unknown`) и точные доказательства.

Опубликовано в npm как [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Веб-инструменты: [baskon.app/ru](https://baskon.app/ru).

---

## Быстрый старт

```sh
bunx @baskon/audit check https://shop.example --path /products/example
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
```

---

## Один движок, три интерфейса и 4 набора правил (21 правило)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="Единый открытый движок для веб-инструментов, CLI/CI и MCP-сервера только для чтения" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="Четыре модульных набора правил: seo, geo, commerce и agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

- **`seo` (7 правил)**: доступность по HTTP, `<title>` и meta description, canonical/hreflang, noindex, `<h1>`, текст в исходном HTML (SSR), URL товаров в XML sitemap.
- **`geo` (5 правил)**: `robots.txt` для 12 ИИ-краулеров, `/llms.txt`, `/agents.md`, JSON-LD сущностей, цитируемый абзац. Блокировка ботов обучения — выбор магазина и никогда не считается `gap`.
- **`commerce` (7 правил)**: `Product` JSON-LD, поля предложения, GTIN/MPN, совпадение видимой цены, доставка, возврат, согласованность фида GMC.
- **`agentic` (2 правила, info)**: `/.well-known/ucp` и `/.well-known/mcp` только для чтения.

---

## CI, MCP-сервер только для чтения и безопасность

Пример GitHub Actions — [`examples/github-action.yml`](../../examples/github-action.yml). MCP-сервер предоставляет **8 инструментов только для чтения** (`audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`):

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

- **Безопасность**: максимум `15` GET-запросов (пауза `>= 2 с`), соблюдение `robots.txt`, мгновенная остановка при `401`/`403`/`429`/`cf-mitigated`, запрет на корзину/оплату/аккаунт и SSRF-защита с привязкой IP в Bun.
- **Разработка**: `bun install && bun run typecheck && bun test`. См. [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md) и [Лицензию MIT](../../LICENSE).
