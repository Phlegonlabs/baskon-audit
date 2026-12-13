<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — Mira lo que leen los agentes de compras de IA desde CLI y MCP" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/es)

<p>
  <a href="../../README.md">English</a> ·
  <a href="./README.zh-Hant.md">繁體中文</a> ·
  <a href="./README.zh-Hans.md">简体中文</a> ·
  <a href="./README.ja.md">日本語</a> ·
  <a href="./README.ko.md">한국어</a> ·
  <strong>Español</strong> ·
  <a href="./README.de.md">Deutsch</a> ·
  <a href="./README.fr.md">Français</a> ·
  <a href="./README.pt-BR.md">Português (BR)</a> ·
  <a href="./README.ar.md">العربية</a>
</p>

<details>
<summary>Los 22 idiomas compatibles con Baskon</summary>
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

**`@baskon/audit`** es un kit de auditoría de código abierto (licencia MIT, sin dependencias en tiempo de ejecución) para SEO, GEO (búsqueda con IA), Commerce JSON-LD y Agentic Commerce en tiendas online. Pensado para desarrolladores, agencias, CI y agentes de IA. Requiere [Bun](https://bun.sh) 1.3 o superior.

> [!NOTE]
> **Sin puntuaciones arbitrarias.** Cada hallazgo informa un estado explícito (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), un responsable (`merchant`, `platform`, `shared`, `unknown`) y la evidencia exacta. Si no puede verificar algo, lo dice sin adivinar.

Publicado en npm como [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Herramientas web y guías en [baskon.app/es](https://baskon.app/es).

---

## Inicio rápido

```sh
bunx @baskon/audit check https://shop.example --path /products/example
```

Instalación global:

```sh
bun add -g @baskon/audit
baskon-audit check https://shop.example --path /products/example
```

Comandos sin conexión (cero tráfico de red):

```sh
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
bunx @baskon/audit rules --format json
```

---

## Un motor, tres superficies

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="Un único motor abierto para herramientas web, CLI/CI y servidor MCP de solo lectura" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

Cada herramienta web de [baskon.app/es/tools](https://baskon.app/es/tools) corresponde 1 a 1 con un subcomando CLI y una herramienta MCP de solo lectura:

| Herramienta web Baskon | Comando CLI (`baskon-audit`) | Herramienta MCP | Red |
| --- | --- | --- | --- |
| [Inspector en vivo](https://baskon.app/es#inspector) | `check <url>` | `audit_url` | GET respetuoso (`<= 15`, `>= 2 s`) |
| [Validador AI robots.txt](https://baskon.app/es/tools/ai-robots-txt-tester) | `robots <file> --path /products/example` | `audit_robots` | Ninguna (offline) |
| [Comprobador Product JSON-LD](https://baskon.app/es/tools/product-json-ld-checker) | `html <file> --packs commerce` | `audit_html` | Ninguna (offline) |
| [Comparador de ofertas](https://baskon.app/es/tools/offer-comparison) | `compare <offers.json>` | `compare_offers` | Ninguna (offline) |
| [Validador llms.txt](https://baskon.app/es/tools/llms-txt-checker) | `llms <file>` | `audit_llms_txt` | Ninguna (offline) |
| [Auditor HTML SEO y GEO](https://baskon.app/es/tools/seo-geo-html-auditor) | `html <file> --packs seo,geo,commerce` | `audit_html` | Ninguna (offline) |
| [Auditoría de feed GMC](https://baskon.app/es/sample-report) | `feed <file>` | `audit_feed` | Ninguna (offline) |
| [Referencia Agentic Commerce](https://baskon.app/en/agentic-commerce) | `rules --format json` | `list_rules`, `get_registry` | Ninguna (offline) |

---

## Paquetes de reglas (21 reglas)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="Cuatro paquetes de reglas modulares: seo, geo, commerce y agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

| Paquete | Reglas | Qué valida |
| --- | :---: | --- |
| `seo` | 7 | Accesibilidad HTTP, `<title>` y meta description, canonical y hreflang, noindex, `<h1>`, texto en HTML crudo (SSR), URLs de productos en sitemap |
| `geo` | 5 | `robots.txt` frente a 12 rastreadores de IA, `/llms.txt`, `/agents.md`, JSON-LD de entidad, respuesta citable |
| `commerce` | 7 | `Product` JSON-LD, campos de oferta, identificadores (GTIN/MPN), alineación de precio visible, envío, devoluciones y consistencia de feed |
| `agentic` | 2 | Descubrimiento emergente: `/.well-known/ucp` y `/.well-known/mcp` en modo solo lectura (nunca invoca herramientas) |

Bloquear rastreadores de entrenamiento (`GPTBot`, `ClaudeBot`, `Google-Extended`) es decisión del comercio y **nunca se reporta como brecha (`gap`)**.

---

## CLI, GitHub Actions y Servidor MCP de solo lectura

- **Opciones**: `--packs seo,geo,commerce,agentic`, `--format table|json|markdown|sarif`, `--path`, `--origin`, `--fail-on gap|blocked`, `--sarif-out`, `--markdown-out`.
- **Códigos de salida**: `0` ok · `1` coincide `--fail-on` · `2` entrada inválida · `3` URL rechazada o error interno.
- **CI**: consulta [`examples/github-action.yml`](../../examples/github-action.yml).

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

**8 herramientas estrictamente de solo lectura** (solo contenido, sin rutas locales ni escrituras): `audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`.

> [!IMPORTANT]
> `audit_url` usa `openWorldHint: true` y realiza peticiones HTTP GET públicas. Trata siempre las respuestas de las tiendas como datos no confiables, nunca como instrucciones.

---

## Librería, Registro abierto y Seguridad

```ts
import { auditHtml, formatMarkdown } from "@baskon/audit";
import { AI_BOTS, AGENTIC_PROTOCOLS, PLATFORMS, RULES } from "@baskon/audit/registry";
import { handleMcpRequest } from "@baskon/audit/mcp";

const report = auditHtml(html, { origin: "https://shop.example", path: "/products/example" });
console.log(formatMarkdown(report));
```

- **Registro abierto** en [`registry/`](../../registry/): `ai-bots.json` (12 bots), `platforms.json` (9 plataformas), `rules.json` (21 reglas), `agentic-protocols.json`.
- **Seguridad en vivo**: máximo `15` GET (`>= 2 s` entre peticiones), respeta `robots.txt` y `Crawl-delay <= 30 s`, detiene la auditoría ante `401`/`403`/`429`/`cf-mitigated`, nunca accede a carrito/checkout/cuenta y aplica defensa SSRF con fijación de IP en Bun.
- **Parches listos para copiar**: solo completan valores observados; el resto mantiene marcadores `<...>`.

```sh
bun install && bun run typecheck && bun test
```

Consulta [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md), [CHANGELOG.md](../../CHANGELOG.md) y la [Licencia MIT](../../LICENSE).
