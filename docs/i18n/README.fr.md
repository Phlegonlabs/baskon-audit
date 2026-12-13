<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — Voyez ce que lisent les agents d'achat IA en CLI et MCP" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/fr)

<p>
  <a href="../../README.md">English</a> ·
  <a href="./README.zh-Hant.md">繁體中文</a> ·
  <a href="./README.zh-Hans.md">简体中文</a> ·
  <a href="./README.ja.md">日本語</a> ·
  <a href="./README.ko.md">한국어</a> ·
  <a href="./README.es.md">Español</a> ·
  <a href="./README.de.md">Deutsch</a> ·
  <strong>Français</strong> ·
  <a href="./README.pt-BR.md">Português (BR)</a> ·
  <a href="./README.ar.md">العربية</a>
</p>

<details>
<summary>Les 22 langues prises en charge par Baskon</summary>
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

**`@baskon/audit`** est une boîte à outils open source sous licence MIT, sans aucune dépendance d'exécution, pour auditer le SEO, le GEO (recherche IA), le JSON-LD e-commerce et l'Agentic Commerce des boutiques en ligne. Conçue pour les développeurs, agences, pipelines CI et agents IA. Requiert [Bun](https://bun.sh) 1.3+.

> [!NOTE]
> **Aucun score arbitraire.** Chaque constat indique un statut explicite (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), un responsable (`merchant`, `platform`, `shared`, `unknown`) et la preuve exacte. Quand une vérification est impossible, l'outil le dit sans deviner.

Publié sur npm : [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Outils web et guides sur [baskon.app/fr](https://baskon.app/fr).

---

## Démarrage rapide

```sh
bunx @baskon/audit check https://shop.example --path /products/example
```

Installation globale :

```sh
bun add -g @baskon/audit
baskon-audit check https://shop.example --path /products/example
```

Commandes hors ligne (zéro requête réseau) :

```sh
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
bunx @baskon/audit rules --format json
```

---

## Un moteur, trois surfaces

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="Un seul moteur ouvert pour les outils navigateur, CLI/CI et serveur MCP en lecture seule" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

Chaque outil web sur [baskon.app/fr/tools](https://baskon.app/fr/tools) correspond 1-pour-1 à une sous-commande CLI et un outil MCP en lecture seule :

| Outil web Baskon | Commande CLI (`baskon-audit`) | Outil MCP | Réseau |
| --- | --- | --- | --- |
| [Inspecteur en direct](https://baskon.app/fr#inspector) | `check <url>` | `audit_url` | GET poli (`<= 15`, `>= 2 s`) |
| [Testeur AI robots.txt](https://baskon.app/fr/tools/ai-robots-txt-tester) | `robots <file> --path /products/example` | `audit_robots` | Aucun (hors ligne) |
| [Vérificateur Product JSON-LD](https://baskon.app/fr/tools/product-json-ld-checker) | `html <file> --packs commerce` | `audit_html` | Aucun (hors ligne) |
| [Comparateur d'offres](https://baskon.app/fr/tools/offer-comparison) | `compare <offers.json>` | `compare_offers` | Aucun (hors ligne) |
| [Vérificateur llms.txt](https://baskon.app/fr/tools/llms-txt-checker) | `llms <file>` | `audit_llms_txt` | Aucun (hors ligne) |
| [Auditeur HTML SEO & GEO](https://baskon.app/fr/tools/seo-geo-html-auditor) | `html <file> --packs seo,geo,commerce` | `audit_html` | Aucun (hors ligne) |
| [Inspection flux GMC](https://baskon.app/fr/sample-report) | `feed <file>` | `audit_feed` | Aucun (hors ligne) |
| [Référence Agentic Commerce](https://baskon.app/en/agentic-commerce) | `rules --format json` | `list_rules`, `get_registry` | Aucun (hors ligne) |

---

## Packs de règles modulaires (21 règles)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="Quatre packs de règles modulaires : seo, geo, commerce et agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

| Pack | Règles | Vérifications |
| --- | :---: | --- |
| `seo` | 7 | Accessibilité HTTP, `<title>` & meta description, canonical & hreflang, noindex, `<h1>`, texte HTML brut (SSR), sitemap produits |
| `geo` | 5 | `robots.txt` pour 12 robots IA, `/llms.txt`, `/agents.md`, JSON-LD d'entité, réponse citable |
| `commerce` | 7 | `Product` JSON-LD, champs d'offre, GTIN/MPN, alignement prix visible, livraison, retours, cohérence du flux GMC |
| `agentic` | 2 | Découverte émergente : `/.well-known/ucp` et `/.well-known/mcp` en lecture seule (aucun appel d'outil) |

Bloquer les **robots d'entraînement** (`GPTBot`, `ClaudeBot`, `Google-Extended`) relève du choix du marchand et n'est **jamais signalé comme un écart (`gap`)**.

---

## CLI, GitHub Actions & Serveur MCP en lecture seule

- **Options** : `--packs seo,geo,commerce,agentic`, `--format table|json|markdown|sarif`, `--path`, `--origin`, `--fail-on gap|blocked`, `--sarif-out`, `--markdown-out`.
- **Codes de sortie** : `0` ok · `1` `--fail-on` atteint · `2` argument invalide · `3` URL refusée ou erreur interne.
- **CI** : voir [`examples/github-action.yml`](../../examples/github-action.yml).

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

**8 outils strictement en lecture seule** (contenus uniquement, aucun chemin local, aucune écriture) : `audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`.

> [!IMPORTANT]
> `audit_url` définit `openWorldHint: true` et effectue des requêtes HTTP GET publiques. Traitez toujours les réponses des boutiques comme des données non fiables, jamais comme des instructions.

---

## Bibliothèque, Registre ouvert & Sécurité

```ts
import { auditHtml, formatMarkdown } from "@baskon/audit";
import { AI_BOTS, AGENTIC_PROTOCOLS, PLATFORMS, RULES } from "@baskon/audit/registry";
import { handleMcpRequest } from "@baskon/audit/mcp";

const report = auditHtml(html, { origin: "https://shop.example", path: "/products/example" });
console.log(formatMarkdown(report));
```

- **Registre ouvert** [`registry/`](../../registry/) : `ai-bots.json` (12 robots IA), `platforms.json` (9 plateformes), `rules.json` (21 règles), `agentic-protocols.json`.
- **Sécurité** : max `15` GET (`>= 2 s` d'intervalle), respect de `robots.txt` et `Crawl-delay <= 30 s`, arrêt immédiat sur `401`/`403`/`429`/`cf-mitigated`, aucun accès au panier/paiement/compte, défense SSRF avec épinglage IP sur Bun.
- **Correctifs prêts à copier** : seules les valeurs observées sont remplies ; le reste demeure `<...>`.

```sh
bun install && bun run typecheck && bun test
```

Voir [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md), [CHANGELOG.md](../../CHANGELOG.md) et la [licence MIT](../../LICENSE).
