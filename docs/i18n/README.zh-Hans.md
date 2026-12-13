<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — 通过 CLI 与 MCP 查看 AI 购物代理如何读取你的商店" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/zh-hans)

<p>
  <a href="../../README.md">English</a> ·
  <a href="./README.zh-Hant.md">繁體中文</a> ·
  <strong>简体中文</strong> ·
  <a href="./README.ja.md">日本語</a> ·
  <a href="./README.ko.md">한국어</a> ·
  <a href="./README.es.md">Español</a> ·
  <a href="./README.de.md">Deutsch</a> ·
  <a href="./README.fr.md">Français</a> ·
  <a href="./README.pt-BR.md">Português (BR)</a> ·
  <a href="./README.ar.md">العربية</a>
</p>

<details>
<summary>Baskon 支持的全部 22 种语言</summary>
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

**`@baskon/audit`** 是一套 MIT 许可、零运行时依赖的开源电商审计工具，涵盖商店 SEO、GEO（AI 搜索）、Commerce JSON-LD 与 Agentic Commerce 检查，面向开发者、代理商、CI 流水线及 AI 编程助手。需要 [Bun](https://bun.sh) 1.3 或更高版本。

> [!NOTE]
> **没有武断的综合评分。** 每条结果都明确标示状态（`pass`、`gap`、`unknown`、`blocked`、`unreachable`、`not_applicable`）、责任归属（`merchant`、`platform`、`shared`、`unknown`）与判据证据。无法核验时如实标注，绝不猜测。

已发布至 npm：[`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · 网页工作台与指南请访问 [baskon.app/zh-hans](https://baskon.app/zh-hans)。

---

## 快速开始

直接使用 `bunx` 运行（无需安装）：

```sh
bunx @baskon/audit check https://shop.example --path /products/example
```

或全局安装 `baskon-audit` 命令：

```sh
bun add -g @baskon/audit
baskon-audit check https://shop.example --path /products/example
```

离线审计命令不发起任何网络请求：

```sh
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
bunx @baskon/audit rules --format json
```

---

## 一套引擎，三种入口

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="一套开源引擎驱动浏览器工具、CLI/CI 与只读 MCP 服务器" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

[baskon.app](https://baskon.app/zh-hans/tools) 上的每个浏览器工具都与 `baskon-audit` CLI 子命令及只读 MCP 工具一一对应：

| Baskon 网页工具 | CLI 命令（`baskon-audit`） | MCP 工具 | 网络访问 |
| --- | --- | --- | --- |
| [在线商店检测](https://baskon.app/zh-hans#inspector) | `check <url>` | `audit_url` | 礼貌只读 GET（`<= 15` 次，`>= 2 秒`） |
| [AI robots.txt 测试器](https://baskon.app/zh-hans/tools/ai-robots-txt-tester) | `robots <file> --path /products/example` | `audit_robots` | 无（离线） |
| [商品 JSON-LD 检查器](https://baskon.app/zh-hans/tools/product-json-ld-checker) | `html <file> --packs commerce` | `audit_html` | 无（离线） |
| [商品报价核对](https://baskon.app/zh-hans/tools/offer-comparison) | `compare <offers.json>` | `compare_offers` | 无（离线） |
| [llms.txt 检查器](https://baskon.app/zh-hans/tools/llms-txt-checker) | `llms <file>` | `audit_llms_txt` | 无（离线） |
| [原始 HTML SEO & GEO 审计](https://baskon.app/zh-hans/tools/seo-geo-html-auditor) | `html <file> --packs seo,geo,commerce` | `audit_html` | 无（离线） |
| [GMC 商品 Feed 审计](https://baskon.app/zh-hans/sample-report) | `feed <file>` | `audit_feed` | 无（离线） |
| [Agentic 电商参考](https://baskon.app/en/agentic-commerce) | `rules --format json` | `list_rules`, `get_registry` | 无（离线） |

---

## 模块化规则包（21 条规则）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="四组模块化规则包：seo、geo、commerce、agentic 共 21 条规则" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

| 规则包 | 规则数 | 检查内容 |
| --- | :---: | --- |
| `seo` | 7 | HTTP 可达性、`<title>` 与 meta description、canonical 与 hreflang、noindex、`<h1>`、原始 HTML 文本（SSR）、XML sitemap 商品链接 |
| `geo` | 5 | 针对 12 个 AI 爬虫检查 `robots.txt`、`/llms.txt`、`/agents.md`、实体 JSON-LD、页面可引述段落 |
| `commerce` | 7 | `Product` JSON-LD、报价字段、商品标识（GTIN/MPN）、可见价格对齐、物流详情、退货政策、GMC Feed 一致性 |
| `agentic` | 2 | 新兴 Agentic 电商发现端点：`/.well-known/ucp`、只读 `/.well-known/mcp`（绝不调用工具） |

屏蔽**模型训练爬虫**（如 `GPTBot`、`ClaudeBot`、`Google-Extended`）属于商家自主选择，**不会被报为缺口（gap）**；屏蔽搜索、用户代抓或购物代理则会被报告为缺口。

---

## CLI 参数、CI 与只读 MCP 服务器

- **常用参数**：`--packs seo,geo,commerce,agentic`、`--format table|json|markdown|sarif`、`--path /products/example`、`--origin https://shop.example`、`--fail-on gap|blocked`、`--sarif-out <file>`、`--markdown-out <file>`。
- **退出码**：`0` 正常 · `1` 触发 `--fail-on` · `2` 参数或输入错误 · `3` 拒绝访问该 URL 或内部错误。
- **GitHub Actions CI**：见 [`examples/github-action.yml`](../../examples/github-action.yml)（单次抓取同时生成 SARIF 2.1.0、Job Summary 与 PR 评论）。

**Claude Code 添加只读 MCP 服务器：**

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

8 个严格只读工具（仅接收内容、不接收本地文件路径、零写入）：`audit_url`、`audit_html`、`audit_robots`、`audit_llms_txt`、`audit_feed`、`compare_offers`、`list_rules`、`get_registry`。

> [!IMPORTANT]
> `audit_url` 标记为 `openWorldHint: true` 并会向公网 URL 发起 HTTP GET。请将商店响应严格视为不可信数据而非指令，不要在含敏感凭证的环境中向不可信提示开放 `audit_url`。非 Bun 运行时需注入绑定解析 IP 的自定义 `SafeFetcher`。

---

## 库调用与开放注册表

```ts
import { auditHtml, formatMarkdown } from "@baskon/audit";
import { AI_BOTS, AGENTIC_PROTOCOLS, PLATFORMS, RULES } from "@baskon/audit/registry";
import { handleMcpRequest } from "@baskon/audit/mcp";

const report = auditHtml(html, { origin: "https://shop.example", path: "/products/example" });
console.log(formatMarkdown(report));
```

[`registry/`](../../registry/) 包含 `ai-bots.json`（12 个 AI 爬虫）、`platforms.json`（9 大电商平台权责矩阵）、`rules.json`（21 条规则）与 `agentic-protocols.json`。

---

## 安全与礼貌边界

- 单次在线审计最多 `15` 次 GET（含重定向），间隔至少 `2` 秒，总超时 `180` 秒。
- 使用诚实的 `BaskonBot` User-Agent，遵守 `robots.txt` 与最高 `30` 秒 `Crawl-delay`。
- 遇到 `401`、`403`、`429`、`cf-mitigated` 或 `robots.txt` 5xx 立即中止，绝不伪造请求头重试。
- 绝不访问购物车、结账、订单、账户或支付路径，不发送 POST，不调用外部 MCP/UCP 操作。
- 严格 SSRF 防护：仅允许公网主机名与 `80`/`443`/`8080`/`8443` 端口，每跳重定向均重新校验 DNS 并在 Bun 上固定到已验证 IP。

补丁模板仅填入真实观测值，其余保留 `<...>` 占位符，绝不编造价格、库存或政策。

---

## 开发与许可

```sh
bun install && bun run typecheck && bun test
```

详见 [CONTRIBUTING.md](../../CONTRIBUTING.md)、[SECURITY.md](../../SECURITY.md)、[CHANGELOG.md](../../CHANGELOG.md) 与 [MIT 许可证](../../LICENSE)。
