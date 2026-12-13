<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — Veja o que os agentes de compras de IA leem via CLI e MCP" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/pt-br)

<p>
  <a href="../../README.md">English</a> ·
  <a href="./README.zh-Hant.md">繁體中文</a> ·
  <a href="./README.zh-Hans.md">简体中文</a> ·
  <a href="./README.ja.md">日本語</a> ·
  <a href="./README.ko.md">한국어</a> ·
  <a href="./README.es.md">Español</a> ·
  <a href="./README.de.md">Deutsch</a> ·
  <a href="./README.fr.md">Français</a> ·
  <strong>Português (BR)</strong> ·
  <a href="./README.ar.md">العربية</a>
</p>

<details>
<summary>Todos os 22 idiomas suportados pelo Baskon</summary>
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

**`@baskon/audit`** é um toolkit open source (licença MIT, zero dependências em tempo de execução) para auditoria de SEO, GEO (busca por IA), Commerce JSON-LD e Agentic Commerce em lojas virtuais. Feito para desenvolvedores, agências, CI e agentes de IA. Requer [Bun](https://bun.sh) 1.3 ou superior.

> [!NOTE]
> **Sem pontuação arbitrária.** Cada achado traz status explícito (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), responsável pela correção (`merchant`, `platform`, `shared`, `unknown`) e a evidência exata. Quando algo não pode ser verificado, ele informa honestamente sem chutar.

Publicado no npm como [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Ferramentas web e guias em [baskon.app/pt-br](https://baskon.app/pt-br).

---

## Início rápido

```sh
bunx @baskon/audit check https://shop.example --path /products/example
```

Instalação global:

```sh
bun add -g @baskon/audit
baskon-audit check https://shop.example --path /products/example
```

Comandos offline (zero tráfego de rede):

```sh
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
bunx @baskon/audit rules --format json
```

---

## Um motor, três superfícies

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="Um único motor aberto para ferramentas no navegador, CLI/CI e servidor MCP somente leitura" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

Cada ferramenta web em [baskon.app/pt-br/tools](https://baskon.app/pt-br/tools) corresponde 1-para-1 a um subcomando CLI e a uma ferramenta MCP somente leitura:

| Ferramenta web Baskon | Comando CLI (`baskon-audit`) | Ferramenta MCP | Rede |
| --- | --- | --- | --- |
| [Inspetor ao vivo](https://baskon.app/pt-br#inspector) | `check <url>` | `audit_url` | GET cortês (`<= 15`, `>= 2 s`) |
| [Testador AI robots.txt](https://baskon.app/pt-br/tools/ai-robots-txt-tester) | `robots <file> --path /products/example` | `audit_robots` | Nenhuma (offline) |
| [Validador Product JSON-LD](https://baskon.app/pt-br/tools/product-json-ld-checker) | `html <file> --packs commerce` | `audit_html` | Nenhuma (offline) |
| [Comparador de ofertas](https://baskon.app/pt-br/tools/offer-comparison) | `compare <offers.json>` | `compare_offers` | Nenhuma (offline) |
| [Validador llms.txt](https://baskon.app/pt-br/tools/llms-txt-checker) | `llms <file>` | `audit_llms_txt` | Nenhuma (offline) |
| [Auditor HTML SEO & GEO](https://baskon.app/pt-br/tools/seo-geo-html-auditor) | `html <file> --packs seo,geo,commerce` | `audit_html` | Nenhuma (offline) |
| [Inspeção de feed GMC](https://baskon.app/pt-br/sample-report) | `feed <file>` | `audit_feed` | Nenhuma (offline) |
| [Referência Agentic Commerce](https://baskon.app/en/agentic-commerce) | `rules --format json` | `list_rules`, `get_registry` | Nenhuma (offline) |

---

## Pacotes de regras modulares (21 regras)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="Quatro pacotes modulares de regras: seo, geo, commerce e agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

| Pacote | Regras | O que verifica |
| --- | :---: | --- |
| `seo` | 7 | Acessibilidade HTTP, `<title>` e meta description, canonical e hreflang, noindex, `<h1>`, texto em HTML puro (SSR), sitemap XML de produtos |
| `geo` | 5 | `robots.txt` para 12 crawlers de IA, `/llms.txt`, `/agents.md`, JSON-LD de entidade, resposta citável |
| `commerce` | 7 | `Product` JSON-LD, campos de oferta, GTIN/MPN, alinhamento de preço visível, frete, devoluções, consistência do feed GMC |
| `agentic` | 2 | Descoberta emergente: `/.well-known/ucp` e `/.well-known/mcp` somente leitura (nunca chama ferramentas) |

Bloquear **crawlers de treinamento** (`GPTBot`, `ClaudeBot`, `Google-Extended`) é escolha do lojista e **nunca é reportado como lacuna (`gap`)**.

---

## CLI, GitHub Actions & Servidor MCP somente leitura

- **Opções**: `--packs seo,geo,commerce,agentic`, `--format table|json|markdown|sarif`, `--path`, `--origin`, `--fail-on gap|blocked`, `--sarif-out`, `--markdown-out`.
- **Códigos de saída**: `0` ok · `1` `--fail-on` acionado · `2` entrada inválida · `3` URL recusada ou erro interno.
- **CI**: veja [`examples/github-action.yml`](../../examples/github-action.yml).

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

**8 ferramentas estritamente somente leitura** (apenas conteúdo, sem caminhos locais e sem gravação): `audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`.

> [!IMPORTANT]
> `audit_url` define `openWorldHint: true` e faz requisições HTTP GET públicas. Trate sempre respostas de lojas como dados não confiáveis, nunca como instruções.

---

## Biblioteca, Registro aberto & Segurança

```ts
import { auditHtml, formatMarkdown } from "@baskon/audit";
import { AI_BOTS, AGENTIC_PROTOCOLS, PLATFORMS, RULES } from "@baskon/audit/registry";
import { handleMcpRequest } from "@baskon/audit/mcp";

const report = auditHtml(html, { origin: "https://shop.example", path: "/products/example" });
console.log(formatMarkdown(report));
```

- **Registro aberto** [`registry/`](../../registry/): `ai-bots.json` (12 bots), `platforms.json` (9 plataformas), `rules.json` (21 regras), `agentic-protocols.json`.
- **Segurança**: no máximo `15` GETs (`>= 2 s` de intervalo), respeita `robots.txt` e `Crawl-delay <= 30 s`, interrompe em `401`/`403`/`429`/`cf-mitigated`, nunca acessa carrinho/checkout/conta e aplica defesa SSRF com fixação de IP no Bun.

```sh
bun install && bun run typecheck && bun test
```

Veja [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md), [CHANGELOG.md](../../CHANGELOG.md) e a [Licença MIT](../../LICENSE).
