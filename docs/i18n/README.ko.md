<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — AI 쇼핑 에이전트가 스토어를 읽는 방식을 CLI와 MCP로 확인" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/ko)

<p>
  <a href="../../README.md">English</a> ·
  <a href="./README.zh-Hant.md">繁體中文</a> ·
  <a href="./README.zh-Hans.md">简体中文</a> ·
  <a href="./README.ja.md">日本語</a> ·
  <strong>한국어</strong> ·
  <a href="./README.es.md">Español</a> ·
  <a href="./README.de.md">Deutsch</a> ·
  <a href="./README.fr.md">Français</a> ·
  <a href="./README.pt-BR.md">Português (BR)</a> ·
  <a href="./README.ar.md">العربية</a>
</p>

<details>
<summary>Baskon이 지원하는 전체 22개 언어</summary>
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

**`@baskon/audit`** 은 개발자, 에이전시, CI 파이프라인, AI 코딩 에이전트를 위한 MIT 라이선스·런타임 의존성 제로 스토어 감사 툴킷입니다. SEO, GEO(AI 검색), Commerce JSON-LD, Agentic Commerce를 점검하며 [Bun](https://bun.sh) 1.3 이상이 필요합니다.

> [!NOTE]
> **자의적인 종합 점수는 제공하지 않습니다.** 모든 항목에 명시적인 상태(`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), 수정 주체(`merchant`, `platform`, `shared`, `unknown`), 그리고 판단 근거 증거를 함께 보고합니다.

npm 패키지: [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · 웹 도구 및 가이드: [baskon.app/ko](https://baskon.app/ko).

---

## 빠른 시작

```sh
bunx @baskon/audit check https://shop.example --path /products/example
```

전역 설치:

```sh
bun add -g @baskon/audit
baskon-audit check https://shop.example --path /products/example
```

오프라인 점검(네트워크 요청 없음):

```sh
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
bunx @baskon/audit rules --format json
```

---

## 하나의 엔진, 세 가지 인터페이스

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="단일 오픈 엔진으로 브라우저 도구, CLI/CI, 읽기 전용 MCP 서버 지원" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

[baskon.app](https://baskon.app/ko/tools) 의 모든 브라우저 도구는 `baskon-audit` CLI 하위 명령 및 읽기 전용 MCP 도구와 1:1로 매핑됩니다.

| Baskon 웹 도구 | CLI 명령 (`baskon-audit`) | MCP 도구 | 네트워크 |
| --- | --- | --- | --- |
| [라이브 스토어 검사](https://baskon.app/ko#inspector) | `check <url>` | `audit_url` | 정중한 읽기 전용 GET (`<= 15`, `>= 2초`) |
| [AI robots.txt 테스터](https://baskon.app/ko/tools/ai-robots-txt-tester) | `robots <file> --path /products/example` | `audit_robots` | 없음 (오프라인) |
| [상품 JSON-LD 검사기](https://baskon.app/ko/tools/product-json-ld-checker) | `html <file> --packs commerce` | `audit_html` | 없음 (오프라인) |
| [상품 오퍼 비교](https://baskon.app/ko/tools/offer-comparison) | `compare <offers.json>` | `compare_offers` | 없음 (오프라인) |
| [llms.txt 검사기](https://baskon.app/ko/tools/llms-txt-checker) | `llms <file>` | `audit_llms_txt` | 없음 (오프라인) |
| [원본 HTML SEO & GEO 감사](https://baskon.app/ko/tools/seo-geo-html-auditor) | `html <file> --packs seo,geo,commerce` | `audit_html` | 없음 (오프라인) |
| [GMC 피드 검사](https://baskon.app/ko/sample-report) | `feed <file>` | `audit_feed` | 없음 (오프라인) |
| [Agentic 커머스 레퍼런스](https://baskon.app/en/agentic-commerce) | `rules --format json` | `list_rules`, `get_registry` | 없음 (오프라인) |

---

## 모듈형 규칙 팩 (21개 규칙)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="4개의 모듈형 규칙 팩: seo, geo, commerce, agentic (총 21개 규칙)" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

| 팩 | 규칙 수 | 점검 항목 |
| --- | :---: | --- |
| `seo` | 7 | HTTP 접근성, `<title>`·메타 설명, canonical·hreflang, noindex, `<h1>`, 원본 HTML 텍스트(SSR), XML 사이트맵 상품 URL |
| `geo` | 5 | 12개 AI 크롤러 대상 `robots.txt`, `/llms.txt`, `/agents.md`, 엔티티 JSON-LD, 인용 가능한 요약 문단 |
| `commerce` | 7 | `Product` JSON-LD, 오퍼 필드, 식별자(GTIN/MPN), 노출 가격 일치, 배송 상세, 반품 정책, GMC 피드 일관성 |
| `agentic` | 2 | 신규 디스커버리 엔드포인트: `/.well-known/ucp`, 읽기 전용 `/.well-known/mcp` (도구 호출 없음) |

**학습용 크롤러**(`GPTBot`, `ClaudeBot`, `Google-Extended` 등) 차단은 판매자의 선택이며 **결함(gap)으로 보고되지 않습니다**. 검색·사용자 요청·쇼핑 에이전트 차단만 결함으로 보고합니다.

---

## CLI 옵션 · GitHub Actions · 읽기 전용 MCP 서버

- **옵션**: `--packs seo,geo,commerce,agentic`, `--format table|json|markdown|sarif`, `--path /products/example`, `--origin https://shop.example`, `--fail-on gap|blocked`, `--sarif-out <file>`, `--markdown-out <file>`.
- **종료 코드**: `0` 정상 · `1` `--fail-on` 일치 · `2` 잘못된 인자/입력 · `3` 거부된 URL 또는 내부 오류.
- **GitHub Actions CI**: [`examples/github-action.yml`](../../examples/github-action.yml) 참고.

**Claude Code 등록:**

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

**Cursor / `.mcp.json`:**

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

엄격한 **읽기 전용 8개 도구** (콘텐츠 입력 전용, 로컬 파일 경로 불가, 쓰기 없음): `audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`.

> [!IMPORTANT]
> `audit_url`은 `openWorldHint: true`이며 공개 URL로 HTTP GET을 수행합니다. 스토어 응답은 항상 신뢰할 수 없는 데이터로 취급하고, 비밀 정보가 있는 환경에서 신뢰할 수 없는 프롬프트에 노출하지 마세요. Bun 외 런타임에서는 IP가 고정된 `SafeFetcher`를 주입해야 합니다.

---

## 라이브러리 및 오픈 레지스트리

```ts
import { auditHtml, formatMarkdown } from "@baskon/audit";
import { AI_BOTS, AGENTIC_PROTOCOLS, PLATFORMS, RULES } from "@baskon/audit/registry";
import { handleMcpRequest } from "@baskon/audit/mcp";

const report = auditHtml(html, { origin: "https://shop.example", path: "/products/example" });
console.log(formatMarkdown(report));
```

[`registry/`](../../registry/) 는 `ai-bots.json`(12개 AI 봇), `platforms.json`(9개 커머스 플랫폼 책임 매트릭스), `rules.json`(21개 규칙), `agentic-protocols.json`의 단일 진실 공급원입니다.

---

## 안전성 및 개발

- 라이브 감사당 최대 `15`회 GET(리다이렉트 포함), 최소 `2`초 간격, `180`초 제한.
- 정직한 `BaskonBot` User-Agent로 `robots.txt` 및 최대 `30`초 `Crawl-delay` 준수.
- `401`/`403`/`429`/`cf-mitigated` 발생 시 즉시 중단하며 우회 재시도를 하지 않습니다.
- 장바구니·결제·주문·계정 경로에 접근하지 않으며, 모든 리다이렉트 홉에서 SSRF DNS 검증 및 Bun IP 고정을 수행합니다.

```sh
bun install && bun run typecheck && bun test
```

자세한 내용은 [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md), [CHANGELOG.md](../../CHANGELOG.md), [MIT 라이선스](../../LICENSE)를 확인하세요.
