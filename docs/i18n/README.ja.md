<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — AIショッピングエージェントがストアをどう読むかをCLIとMCPで確認" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/ja)

<p>
  <a href="../../README.md">English</a> ·
  <a href="./README.zh-Hant.md">繁體中文</a> ·
  <a href="./README.zh-Hans.md">简体中文</a> ·
  <strong>日本語</strong> ·
  <a href="./README.ko.md">한국어</a> ·
  <a href="./README.es.md">Español</a> ·
  <a href="./README.de.md">Deutsch</a> ·
  <a href="./README.fr.md">Français</a> ·
  <a href="./README.pt-BR.md">Português (BR)</a> ·
  <a href="./README.ar.md">العربية</a>
</p>

<details>
<summary>Baskon が対応する全 22 言語</summary>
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

**`@baskon/audit`** は、開発者・エージェンシー・CIパイプライン・AIコーディングエージェント向けの MIT ライセンス・ランタイム依存ゼロのストア監査ツールキットです。SEO、GEO（AI検索）、Commerce JSON-LD、Agentic Commerce を検証します。[Bun](https://bun.sh) 1.3 以上が必要です。

> [!NOTE]
> **曖昧な総合スコアは出しません。** すべての検出項目に明示的なステータス（`pass`、`gap`、`unknown`、`blocked`、`unreachable`、`not_applicable`）、修正担当（`merchant`、`platform`、`shared`、`unknown`）、および根拠となる証拠を出力します。検証できない項目は推測せず正直に報告します。

npm 公開パッケージ：[`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · Webツール・ガイド：[baskon.app/ja](https://baskon.app/ja)。

---

## クイックスタート

`bunx` でインストール不要で即実行：

```sh
bunx @baskon/audit check https://shop.example --path /products/example
```

グローバルインストールする場合：

```sh
bun add -g @baskon/audit
baskon-audit check https://shop.example --path /products/example
```

オフライン検証コマンド（外部通信なし）：

```sh
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
bunx @baskon/audit rules --format json
```

---

## 1つのエンジン、3つのサーフェス

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="単一のオープンエンジンからブラウザツール、CLI/CI、読み取り専用MCPサーバーへ展開" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

[baskon.app](https://baskon.app/ja/tools) の各ブラウザツールは `baskon-audit` CLI サブコマンドおよび読み取り専用 MCP ツールと 1 対 1 で対応しています。

| Baskon Web ツール | CLI コマンド（`baskon-audit`） | MCP ツール | 通信 |
| --- | --- | --- | --- |
| [ライブストア検査](https://baskon.app/ja#inspector) | `check <url>` | `audit_url` | 礼儀正しい読み取り専用 GET（`<= 15`, `>= 2 秒`） |
| [AI robots.txt テスター](https://baskon.app/ja/tools/ai-robots-txt-tester) | `robots <file> --path /products/example` | `audit_robots` | なし（オフライン） |
| [商品 JSON-LD チェッカー](https://baskon.app/ja/tools/product-json-ld-checker) | `html <file> --packs commerce` | `audit_html` | なし（オフライン） |
| [オファー価格比較](https://baskon.app/ja/tools/offer-comparison) | `compare <offers.json>` | `compare_offers` | なし（オフライン） |
| [llms.txt チェッカー](https://baskon.app/ja/tools/llms-txt-checker) | `llms <file>` | `audit_llms_txt` | なし（オフライン） |
| [Raw HTML SEO & GEO 監査](https://baskon.app/ja/tools/seo-geo-html-auditor) | `html <file> --packs seo,geo,commerce` | `audit_html` | なし（オフライン） |
| [GMC フィード検査](https://baskon.app/ja/sample-report) | `feed <file>` | `audit_feed` | なし（オフライン） |
| [Agentic Commerce リファレンス](https://baskon.app/en/agentic-commerce) | `rules --format json` | `list_rules`, `get_registry` | なし（オフライン） |

---

## モジュール式ルールパック（全 21 ルール）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="4つのルールパック：seo、geo、commerce、agentic（全21ルール）" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

| パック | ルール数 | チェック内容 |
| --- | :---: | --- |
| `seo` | 7 | HTTP 到達性、`<title>` と meta description、canonical・hreflang、noindex、`<h1>`、生 HTML テキスト（SSR）、XML サイトマップ商品 URL |
| `geo` | 5 | 12 種の AI クローラーに対する `robots.txt`、`/llms.txt`、`/agents.md`、エンティティ JSON-LD、引用可能な回答段落 |
| `commerce` | 7 | `Product` JSON-LD、オファー項目、識別子（GTIN/MPN）、表示価格との整合性、配送詳細、返品ポリシー、GMC フィード整合性 |
| `agentic` | 2 | 新興ディスカバリ仕様：`/.well-known/ucp`、読み取り専用 `/.well-known/mcp`（ツール呼び出しは行いません） |

**モデル学習用クローラー**（`GPTBot`、`ClaudeBot`、`Google-Extended` 等）のブロックはマーチャントの裁量であり、**ギャップとして報告されません**。検索・ユーザー代行取得・ショッピングエージェントのブロックのみギャップとして報告します。

---

## CLI オプション・GitHub Actions・読み取り専用 MCP サーバー

- **主なオプション**: `--packs seo,geo,commerce,agentic`、`--format table|json|markdown|sarif`、`--path /products/example`、`--origin https://shop.example`、`--fail-on gap|blocked`、`--sarif-out <file>`、`--markdown-out <file>`。
- **終了コード**: `0` 正常 · `1` `--fail-on` 一致 · `2` 引数または入力エラー · `3` URL 拒否または内部エラー。
- **GitHub Actions CI**: [`examples/github-action.yml`](../../examples/github-action.yml) を参照（1 回のクロールで SARIF 2.1.0 アップロード、Job Summary、PR コメントを出力）。

**Claude Code への登録：**

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

**Cursor / `.mcp.json`：**

```json
{
  "mcpServers": {
    "baskon-audit": {
      "command": "bunx",
      "args": ["@baskon/audit@0.1.2", "mcp"]
    }
  }
}
```

厳格な**読み取り専用 8 ツール**（コンテンツ入力のみ・ファイルパス不可・書き込みゼロ）：`audit_url`、`audit_html`、`audit_robots`、`audit_llms_txt`、`audit_feed`、`compare_offers`、`list_rules`、`get_registry`。

> [!IMPORTANT]
> `audit_url` は `openWorldHint: true` を持ち公開 URL へ HTTP GET を送信します。ストアからの応答は常に信頼できないデータとして扱い、機密情報を含む環境で信頼できないプロンプトに公開しないでください。Bun 以外のランタイムでは IP ピン留めされた `SafeFetcher` を注入してください。

---

## ライブラリとオープンレジストリ

```ts
import { auditHtml, formatMarkdown } from "@baskon/audit";
import { AI_BOTS, AGENTIC_PROTOCOLS, PLATFORMS, RULES } from "@baskon/audit/registry";
import { handleMcpRequest } from "@baskon/audit/mcp";

const report = auditHtml(html, { origin: "https://shop.example", path: "/products/example" });
console.log(formatMarkdown(report));
```

[`registry/`](../../registry/) は `ai-bots.json`（12 AI クローラー）、`platforms.json`（9 プラットフォーム責任分界）、`rules.json`（21 ルール）、`agentic-protocols.json` を提供する単一の信頼ソースです。

---

## 安全性と礼儀正しいクロール境界

- 1 回のライブ監査は最大 `15` GET（リダイレクト込み）、間隔 `2` 秒以上、制限時間 `180` 秒。
- `BaskonBot` User-Agent を名乗り、`robots.txt` と最大 `30` 秒の `Crawl-delay` を遵守。
- `401`/`403`/`429`/`cf-mitigated` や `robots.txt` 5xx では即停止し、偽装リトライを行いません。
- カート・チェックアウト・注文・アカウント・決済パスには一切アクセスせず、POST や外部ツール実行も行いません。
- 厳格な SSRF 防御：公開ホスト名かつポート `80`/`443`/`8080`/`8443` のみ許可し、全リダイレクトで DNS 再検証および Bun 上での IP ピン留めを実施。

コピー可能なパッチは実測値のみ埋め込み、未確認項目は `<...>` プレースホルダーのまま残します。

---

## 開発とライセンス

```sh
bun install && bun run typecheck && bun test
```

詳細は [CONTRIBUTING.md](../../CONTRIBUTING.md)・[SECURITY.md](../../SECURITY.md)・[CHANGELOG.md](../../CHANGELOG.md)・[MIT License](../../LICENSE) をご覧ください。
