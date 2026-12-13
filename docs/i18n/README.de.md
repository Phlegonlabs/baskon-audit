<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — Sieh, was KI-Shopping-Agenten in CLI und MCP lesen" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/de)

<p>
  <a href="../../README.md">English</a> ·
  <a href="./README.zh-Hant.md">繁體中文</a> ·
  <a href="./README.zh-Hans.md">简体中文</a> ·
  <a href="./README.ja.md">日本語</a> ·
  <a href="./README.ko.md">한국어</a> ·
  <a href="./README.es.md">Español</a> ·
  <strong>Deutsch</strong> ·
  <a href="./README.fr.md">Français</a> ·
  <a href="./README.pt-BR.md">Português (BR)</a> ·
  <a href="./README.ar.md">العربية</a>
</p>

<details>
<summary>Alle 22 von Baskon unterstützten Sprachen</summary>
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

**`@baskon/audit`** ist ein Open-Source-Audit-Toolkit (MIT-Lizenz, null Laufzeitabhängigkeiten) für Shop-SEO, GEO (KI-Suche), Commerce JSON-LD und Agentic Commerce — für Entwickler, Agenturen, CI-Pipelines und KI-Coding-Agenten. Erfordert [Bun](https://bun.sh) 1.3 oder neuer.

> [!NOTE]
> **Kein willkürlicher Gesamtscore.** Jeder Befund nennt Status (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), Zuständigkeit (`merchant`, `platform`, `shared`, `unknown`) und konkrete Nachweise. Was nicht prüfbar ist, wird ehrlich markiert statt geraten.

Auf npm als [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Web-Workbench & Guides auf [baskon.app/de](https://baskon.app/de).

---

## Schnellstart

```sh
bunx @baskon/audit check https://shop.example --path /products/example
```

Global installieren:

```sh
bun add -g @baskon/audit
baskon-audit check https://shop.example --path /products/example
```

Offline-Prüfungen (kein Netzwerkverkehr):

```sh
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
bunx @baskon/audit rules --format json
```

---

## Eine Engine, drei Oberflächen

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="Eine offene Engine für Browser-Workbench, CLI/CI und schreibgeschützten MCP-Server" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

Jedes Browser-Tool auf [baskon.app/de/tools](https://baskon.app/de/tools) entspricht 1:1 einem CLI-Befehl und einem schreibgeschützten MCP-Tool:

| Baskon Web-Tool | CLI-Befehl (`baskon-audit`) | MCP-Tool | Netzwerk |
| --- | --- | --- | --- |
| [Live-Shop-Inspektor](https://baskon.app/de#inspector) | `check <url>` | `audit_url` | Höfliches GET (`<= 15`, `>= 2 s`) |
| [AI robots.txt Tester](https://baskon.app/de/tools/ai-robots-txt-tester) | `robots <file> --path /products/example` | `audit_robots` | Keines (offline) |
| [Product JSON-LD Prüfer](https://baskon.app/de/tools/product-json-ld-checker) | `html <file> --packs commerce` | `audit_html` | Keines (offline) |
| [Angebotsvergleich](https://baskon.app/de/tools/offer-comparison) | `compare <offers.json>` | `compare_offers` | Keines (offline) |
| [llms.txt Prüfer](https://baskon.app/de/tools/llms-txt-checker) | `llms <file>` | `audit_llms_txt` | Keines (offline) |
| [Raw-HTML SEO & GEO Auditor](https://baskon.app/de/tools/seo-geo-html-auditor) | `html <file> --packs seo,geo,commerce` | `audit_html` | Keines (offline) |
| [GMC-Feed-Prüfung](https://baskon.app/de/sample-report) | `feed <file>` | `audit_feed` | Keines (offline) |
| [Agentic-Commerce-Referenz](https://baskon.app/en/agentic-commerce) | `rules --format json` | `list_rules`, `get_registry` | Keines (offline) |

---

## Modulare Regelpakete (21 Regeln)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="Vier modulare Regelpakete: seo, geo, commerce und agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

| Paket | Regeln | Prüfungen |
| --- | :---: | --- |
| `seo` | 7 | HTTP-Erreichbarkeit, `<title>` & Meta-Description, Canonical & hreflang, noindex, `<h1>`, SSR-Rohtext, Produkt-URLs in XML-Sitemap |
| `geo` | 5 | `robots.txt` gegen 12 KI-Crawler, `/llms.txt`, `/agents.md`, Entity-JSON-LD, zitierfähige Antwort |
| `commerce` | 7 | `Product` JSON-LD, Angebotsfelder, GTIN/MPN, sichtbarer Preisvergleich, Versand, Rückgabe, GMC-Feed-Konsistenz |
| `agentic` | 2 | Neue Discovery-Endpunkte: `/.well-known/ucp`, schreibgeschütztes `/.well-known/mcp` (keine Tool-Aufrufe) |

Das Blockieren von **Trainings-Crawlern** (`GPTBot`, `ClaudeBot`, `Google-Extended`) ist Händlersache und wird **nie als Lücke (`gap`) gewertet**.

---

## CLI, GitHub Actions & Schreibgeschützter MCP-Server

- **Optionen**: `--packs seo,geo,commerce,agentic`, `--format table|json|markdown|sarif`, `--path`, `--origin`, `--fail-on gap|blocked`, `--sarif-out`, `--markdown-out`.
- **Exit-Codes**: `0` ok · `1` `--fail-on` getroffen · `2` ungültige Eingabe · `3` abgelehnte URL oder interner Fehler.
- **CI**: siehe [`examples/github-action.yml`](../../examples/github-action.yml).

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

**8 streng schreibgeschützte Tools** (nur Inhalte, keine lokalen Dateipfade, keine Schreibvorgänge): `audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`.

> [!IMPORTANT]
> `audit_url` setzt `openWorldHint: true` und sendet öffentliche HTTP-GET-Anfragen. Behandle Shop-Antworten stets als nicht vertrauenswürdige Daten, niemals als Anweisungen.

---

## Bibliothek, Open Registry & Sicherheit

```ts
import { auditHtml, formatMarkdown } from "@baskon/audit";
import { AI_BOTS, AGENTIC_PROTOCOLS, PLATFORMS, RULES } from "@baskon/audit/registry";
import { handleMcpRequest } from "@baskon/audit/mcp";

const report = auditHtml(html, { origin: "https://shop.example", path: "/products/example" });
console.log(formatMarkdown(report));
```

- **Open Registry** in [`registry/`](../../registry/): `ai-bots.json` (12 KI-Crawler), `platforms.json` (9 Plattformen), `rules.json` (21 Regeln), `agentic-protocols.json`.
- **Sicherheit**: max. `15` GETs (`>= 2 s` Abstand), respektiert `robots.txt` & `Crawl-delay <= 30 s`, stoppt bei `401`/`403`/`429`/`cf-mitigated`, berührt niemals Warenkorb/Checkout/Konto und erzwingt IP-gepinnten SSRF-Schutz in Bun.
- **Kopierfertige Patches** füllen nur beobachtete Werte; alles andere bleibt `<...>`.

```sh
bun install && bun run typecheck && bun test
```

Siehe [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md), [CHANGELOG.md](../../CHANGELOG.md) und [MIT-Lizenz](../../LICENSE).
