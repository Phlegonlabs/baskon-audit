<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — 透過 CLI 與 MCP 查看 AI 購物代理如何讀取你的商店" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/zh-hant/open-source)

<p>
  <a href="../../README.md">English</a> ·
  <strong>繁體中文</strong> ·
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
<summary>Baskon 支援的全部 22 種語言</summary>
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

**`@baskon/audit`** 是一套 MIT 授權、零執行期相依的開源電商檢測工具，涵蓋商店 SEO、GEO（AI 搜尋）、Commerce JSON-LD 與 Agentic Commerce 檢查，專為開發者、代理商、CI 流程與 AI 寫程式助手設計。需要 [Bun](https://bun.sh) 1.3 以上版本。

> [!NOTE]
> **沒有武斷的總分。** 每一項結果都明確標示狀態（`pass`、`gap`、`unknown`、`blocked`、`unreachable`、`not_applicable`）、權責歸屬（`merchant`、`platform`、`shared`、`unknown`）與判讀依據。無法驗證的項目會如實標示，絕不臆測。

已公開發布於 npm：[`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · 線上工具與中文文件請見 [baskon.app/zh-hant/open-source](https://baskon.app/zh-hant/open-source)。

---

## 快速開始

直接透過 `bunx` 執行（免安裝）：

```sh
bunx @baskon/audit check https://shop.example --path /products/example
```

或全域安裝取得 `baskon-audit` 指令：

```sh
bun add -g @baskon/audit
baskon-audit check https://shop.example --path /products/example
```

離線檢測指令完全不發出任何網路連線：

```sh
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
bunx @baskon/audit rules --format json
```

---

## 一套開源引擎，三種使用介面

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="一套開源引擎驅動瀏覽器工具、CLI/CI 與唯讀 MCP 伺服器" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

[baskon.app](https://baskon.app/zh-hant/tools) 上每一支瀏覽器工具皆 1 對 1 對應 `baskon-audit` CLI 子指令與唯讀 MCP 工具：

| Baskon 網頁工具 | CLI 指令（`baskon-audit`） | MCP 工具 | 網路存取 |
| --- | --- | --- | --- |
| [線上商店四層檢測](https://baskon.app/zh-hant#inspector) | `check <url>` | `audit_url` | 禮貌唯讀 GET（`<= 15` 次、`>= 2 秒`） |
| [AI robots.txt 測試器](https://baskon.app/zh-hant/tools/ai-robots-txt-tester) | `robots <file> --path /products/example` | `audit_robots` | 無（離線） |
| [商品 JSON-LD 檢查器](https://baskon.app/zh-hant/tools/product-json-ld-checker) | `html <file> --packs commerce` | `audit_html` | 無（離線） |
| [商品報價比對](https://baskon.app/zh-hant/tools/offer-comparison) | `compare <offers.json>` | `compare_offers` | 無（離線） |
| [llms.txt 檢查器](https://baskon.app/zh-hant/tools/llms-txt-checker) | `llms <file>` | `audit_llms_txt` | 無（離線） |
| [原始 HTML SEO 與 GEO 體檢](https://baskon.app/zh-hant/tools/seo-geo-html-auditor) | `html <file> --packs seo,geo,commerce` | `audit_html` | 無（離線） |
| [GMC 商品 Feed 檢測](https://baskon.app/zh-hant/sample-report) | `feed <file>` | `audit_feed` | 無（離線） |
| [Agentic 電商參考手冊](https://baskon.app/zh-hant/agentic-commerce) | `rules --format json` | `list_rules`, `get_registry` | 無（離線） |

---

## 模組化規則包（21 項規則）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="四組模組化規則包：seo、geo、commerce、agentic 共 21 項規則" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

| 規則包 | 規則數 | 檢查項目 |
| --- | :---: | --- |
| `seo` | 7 | HTTP 可達性、`<title>` 與 meta description、canonical 與 hreflang、noindex、`<h1>`、原始 HTML 文字（SSR）、XML sitemap 商品網址 |
| `geo` | 5 | 針對 12 支 AI 爬蟲驗證 `robots.txt`、`/llms.txt`、`/agents.md`、實體 JSON-LD、頁面可擷取摘要段落 |
| `commerce` | 7 | `Product` JSON-LD、報價欄位、商品識別碼（GTIN/MPN）、頁面售價一致性、運送資訊、退貨政策、GMC Feed 一致性 |
| `agentic` | 2 | 新興 Agentic 電商探索端點：`/.well-known/ucp`、唯讀 `/.well-known/mcp`（絕不呼叫工具） |

封鎖**模型訓練爬蟲**（如 `GPTBot`、`ClaudeBot`、`Google-Extended`）屬於商家自主決定，**絕不會被標示為缺漏（gap）**；封鎖搜尋、使用者代抓或購物代理則會回報缺漏。

---

## CLI 參數參考

| 選項 | 說明 |
| --- | --- |
| `--packs seo,geo,commerce,agentic` | 指定執行的規則包。核心組：`seo`、`geo`、`commerce`；協議探索組：`agentic`。預設全部執行。 |
| `--format table\|json\|markdown\|sarif` | 輸出格式。`markdown` 為工程交接摘要；`sarif` 輸出 SARIF 2.1.0。 |
| `--path /products/example` | 指定線上商店抽樣商品頁路徑，或 `robots.txt` 測試路徑。 |
| `--origin https://shop.example` | 離線 HTML 檢測的商店來源網域。 |
| `--fail-on gap\|blocked` | 命中時以結束碼 `1` 失敗。`gap` 包含 `blocked` 與 `unreachable`。`info` 等級規則永不造成失敗。 |
| `--sarif-out <file>`、`--markdown-out <file>` | 單次抓取同時輸出多份檔案，避免重複存取商店。 |

**結束碼：** `0` 正常 · `1` 命中 `--fail-on` · `2` 參數或輸入錯誤 · `3` 網址遭拒絕或內部錯誤。

---

## GitHub Actions CI 與唯讀 MCP 伺服器

CI 範例請見 [`examples/github-action.yml`](../../examples/github-action.yml)，單次檢測即可上傳 SARIF 2.1.0 至 GitHub Code Scanning、寫入 Job Summary 並於 PR 留言。

**Claude Code 一行加入 MCP：**

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

**Cursor / `.mcp.json`**（建議鎖定版本確保執行一致）：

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

共提供 **8 支嚴格唯讀工具**（僅接收內容，不收本機路徑、不寫入任何資料）：`audit_url`、`audit_html`、`audit_robots`、`audit_llms_txt`、`audit_feed`、`compare_offers`、`list_rules`、`get_registry`。

> [!IMPORTANT]
> `audit_url` 標記 `openWorldHint: true` 並會對公開網址發出 HTTP GET。請一律將商店回應視為不受信任的資料（絕非指令），切勿在含機密資訊的環境下讓未受信任提示直接觸發 `audit_url`。非 Bun 環境呼叫函式庫時須自行注入綁定解析 IP 的 `SafeFetcher`。

---

## 函式庫與開放登錄表

```ts
import { auditHtml, formatMarkdown } from "@baskon/audit";
import { AI_BOTS, AGENTIC_PROTOCOLS, PLATFORMS, RULES } from "@baskon/audit/registry";
import { handleMcpRequest } from "@baskon/audit/mcp";

const report = auditHtml(html, { origin: "https://shop.example", path: "/products/example" });
console.log(formatMarkdown(report));
```

[`registry/`](../../registry/) 為 Baskon 網頁與 CLI 共用的單一真相來源：`ai-bots.json`（12 支 AI 爬蟲）、`platforms.json`（9 大電商平台權責與修改路徑）、`rules.json`（21 項規則）、`agentic-protocols.json`（公開網頁標準與禮貌抓取政策）。

---

## 線上檢測安全與禮貌界線

- **請求上限**：單次最多 `15` 次 GET（含轉址），每次間隔至少 `2` 秒，上限 `180` 秒。
- **誠實識別**：使用 `BaskonBot` User-Agent 並遵守 `robots.txt` 與最高 `30` 秒 `Crawl-delay`。
- **遇阻即停**：收到 `401`、`403`、`429`、`cf-mitigated` 或 `robots.txt` 5xx 立即結束，絕不偽裝標頭重試。
- **嚴格唯讀**：絕不存取購物車、結帳、訂單、會員或金流路徑，不送 POST，不呼叫 MCP `tools/call` 或 UCP 交易操作。
- **SSRF 防護**：僅允許公開網域的 `http(s)` 與 `80`/`443`/`8080`/`8443` 埠；拒絕 IP 字面值、私有網段與非公開 DNS 解析，每一跳轉址皆重新驗證並在 Bun 上鎖定已驗證 IP。

修補程式碼（`Product` JSON-LD、`robots.txt`、`llms.txt`）僅填入實際觀測到的數值，其餘保留 `<...>` 佔位符，絕不捏造價格、庫存或政策。

---

## 開發與授權

```sh
bun install && bun run typecheck && bun test
```

詳見 [CONTRIBUTING.md](../../CONTRIBUTING.md)、[SECURITY.md](../../SECURITY.md)、[CHANGELOG.md](../../CHANGELOG.md) 與 [MIT 授權條款](../../LICENSE)。
