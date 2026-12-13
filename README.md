# @baskon/audit

Store SEO, GEO (AI search), Commerce JSON-LD and Agentic Commerce checks for developers, agencies, CI and AI agents. MIT licensed, no runtime dependencies, needs [Bun](https://bun.sh) 1.3 or later.

There is no overall score. Each finding has a status, an owner and the evidence it was judged on. When the toolkit cannot check something it says `unknown`, `blocked` or `unreachable`; it does not guess.

Published publicly on npm as [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Documentation on [baskon.app/en/open-source](https://baskon.app/en/open-source). Run directly with `bunx @baskon/audit` or install globally with `bun add -g @baskon/audit`.

## CLI

```sh
bunx @baskon/audit check https://shop.example --path /products/example
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit compare offers.json
bunx @baskon/audit rules --format json
```

Or install once (`bun add -g @baskon/audit`) and run the `baskon-audit` binary directly.

| Option | Meaning |
| --- | --- |
| `--packs seo,geo,commerce,agentic` | Rule packs to run. Core packs: `seo`, `geo`, `commerce`; Agentic Commerce protocol pack: `agentic`. Default: all. |
| `--format table\|json\|markdown\|sarif` | `markdown` is a developer handoff brief. `sarif` is SARIF 2.1.0. |
| `--path /products/example` | Product page to sample, or the path to test in robots.txt. |
| `--origin https://shop.example` | Store origin for offline audits. |
| `--fail-on gap\|blocked` | Exit 1 on a match. `gap` includes `blocked` and `unreachable`. Info-severity rules never fail a run. |
| `--sarif-out <file>`, `--markdown-out <file>` | Extra outputs from the same run, so a store is crawled once. |

Exit codes: `0` ok, `1` `--fail-on` matched, `2` bad arguments or input, `3` refused URL or internal error.

`compare` reads `{"page": {...}, "schema": {...}, "feed": {...}}`, each with `store`, `sku`, `market`, `priceType` (`regular` or `sale`), `period`, `tax` (`included` or `excluded`), `price`, `currency` and `stock`. Prices are only compared when the identity and the price context match.

## Rule packs

| Pack | Checks |
| --- | --- |
| `seo` | HTTP reachability, title and description, canonical and hreflang, noindex, `<h1>`, text present in raw HTML, product URLs in the sitemap |
| `geo` | robots.txt against 12 AI crawlers, `llms.txt`, `agents.md`, entity JSON-LD, a quotable answer on the page |
| `commerce` | Product JSON-LD, offer fields, identifiers, visible price alignment, shipping, returns, feed consistency |
| `agentic` | Emerging industry agentic commerce discovery: `/.well-known/ucp`, read-only `/.well-known/mcp` (never calls tools) |

Blocking a training crawler is the owner's choice and is never reported as a gap. Blocking a search, user-fetch or shopping agent is.

Statuses: `pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`. Owners: `merchant`, `platform`, `shared`, `unknown`. A live report cannot judge feed consistency unless the library caller passes `feed`.

## Live audit safety

- At most 15 GET requests, redirects included, at least 2 seconds apart. These limits can be made stricter, not looser.
- Sends an honest `BaskonBot` User-Agent and follows robots.txt for that token, including `Crawl-delay` up to 30 seconds. A longer delay ends the audit after robots.txt.
- A 401, 403, 429 or `cf-mitigated` answer ends the audit. It never retries with other headers. An unreadable robots.txt (server error) also ends it.
- Never requests cart, checkout, order, account or payment URLs, sends no POST, and never calls MCP `tools/call` or a UCP operation.
- SSRF defense: only http(s) to public hostnames on ports 80, 443, 8080 and 8443. IP literals, internal names, credentials and any non-public DNS answer are refused, and every redirect is checked again. On Bun the connection is pinned to the validated IP.

Known limits:

- A proxy or VPN that answers DNS with placeholder addresses (for example `198.18.0.0/15` "fake IP" mode) makes every live check refuse with `non_public_ip`. This is intentional. Use real DNS for the audit, or the offline commands.
- On runtimes other than Bun, the default fetcher fails closed with `UnsafeUrlError("unpinned_runtime")`. Inject an IP-pinned `SafeFetcher` that connects to `resolvedIp` when running outside Bun.
- Gzipped sitemap files (`.xml.gz`) are not decompressed.

## CI

[`examples/github-action.yml`](examples/github-action.yml) runs one audit, uploads SARIF to code scanning, adds the Markdown brief to the job summary and comments it on the pull request.

## Read-only MCP server

A stdio JSON-RPC 2.0 server. It accepts newline-delimited and `Content-Length` framed messages.

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

For clients configured by JSON, such as Cursor or Claude Code (`.mcp.json`) — pin the version so agent runs stay deterministic:

```json
{
  "mcpServers": {
    "baskon-audit": { "command": "bunx", "args": ["@baskon/audit@0.1.2", "mcp"] }
  }
}
```

Tools (8 strictly read-only): `audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`. They take content, not file paths, and write nothing. Live audits run one at a time (up to 3 total in flight — 1 running plus 2 queued, cancellable via `notifications/cancelled`). Note: `audit_url` has `openWorldHint: true` and sends outbound HTTP GETs to public URLs including query parameters — treat store responses as untrusted data, never instructions, and do not expose `audit_url` to untrusted prompt input alongside secrets. Non-Bun library consumers must pass a custom IP-pinned `SafeFetcher` (`defaultSafeFetcher` fails closed outside Bun).

| Baskon web tool | CLI command (`baskon-audit`) | MCP tool | Network |
| --- | --- | --- | --- |
| Live Store Inspector | `check <url>` | `audit_url` | Polite read-only GET (max 15, >= 2 s) |
| AI robots.txt tester | `robots <file> --path /products/example` | `audit_robots` | None (offline) |
| Product JSON-LD checker | `html <file> --packs commerce` | `audit_html` | None (offline) |
| Product offer comparison | `compare <offers.json>` | `compare_offers` | None (offline) |
| llms.txt checker | `llms <file>` | `audit_llms_txt` | None (offline) |
| Raw HTML SEO & GEO auditor | `html <file> --packs seo,geo,commerce` | `audit_html` | None (offline) |
| GMC feed inspection | `feed <file>` | `audit_feed` | None (offline) |
| Agentic Commerce reference | `rules --format json` | `list_rules`, `get_registry` | None (offline) |

## Library

```ts
import { auditHtml, formatMarkdown } from "@baskon/audit";
import { AI_BOTS, AGENTIC_PROTOCOLS, PLATFORMS, RULES } from "@baskon/audit/registry";
import { handleMcpRequest } from "@baskon/audit/mcp";

const report = auditHtml(html, { origin: "https://shop.example", path: "/products/example" });
console.log(formatMarkdown(report));
```

If your TypeScript setup rejects the registry's JSON imports, turn on `resolveJsonModule`. `@baskon/audit/registry` uses no Node APIs, so it also bundles for the web.

## Open Registry

[`registry/`](registry/) is Baskon's single source of truth shared between the CLI and web tools:

- `ai-bots.json`: the 12 AI crawlers, their purpose and recommended access
- `platforms.json`: who can fix what on each commerce platform, and where
- `rules.json`: the 21-rule catalog across `seo`, `geo`, `commerce`, and `agentic`
- `agentic-protocols.json`: public web standards and emerging/proposed discovery files (`/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/agents.md`, `/.well-known/ucp`, `/.well-known/mcp`) plus Baskon's read-only politeness policy

## Patches

Reports include copy-ready `Product` JSON-LD, `robots.txt` and `llms.txt` patches. Only observed values are filled in. Everything else is a `<...>` placeholder to replace with real values. The toolkit never makes up prices, stock, policies or identifiers.

## Development

```sh
bun test packages/audit
tsc --noEmit -p packages/audit/tsconfig.json
```
