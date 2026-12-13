<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/banner-light.svg">
  <img alt="@baskon/audit — जानें कि AI शॉपिंग एजेंट CLI और MCP में आपके स्टोर को कैसे पढ़ते हैं" src="../../assets/banner-light.svg" width="100%">
</picture>

<br>

[![npm version](https://img.shields.io/npm/v/%40baskon%2Faudit?style=flat-square&label=%40baskon%2Faudit&color=111312&labelColor=C9F238)](https://www.npmjs.com/package/@baskon/audit)
[![CI](https://img.shields.io/github/actions/workflow/status/Phlegonlabs/baskon-audit/ci.yml?branch=main&style=flat-square&label=CI&labelColor=111312)](https://github.com/Phlegonlabs/baskon-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C9F238?style=flat-square&labelColor=111312)](../../LICENSE)
[![Runtime: Bun >=1.3](https://img.shields.io/badge/Bun-%3E%3D1.3-111312?style=flat-square&labelColor=2A312D)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/dependencies-0-166534?style=flat-square&labelColor=111312)](../../package.json)
[![Web Workbench](https://img.shields.io/badge/web-baskon.app-111312?style=flat-square&labelColor=2A312D)](https://baskon.app/hi)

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
<summary>Baskon द्वारा समर्थित सभी 22 भाषाएँ</summary>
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
  <strong>हिन्दी</strong> ·
  <a href="./README.he.md">עברית</a>
</p>
</details>

</div>

---

**`@baskon/audit`** ऑनलाइन स्टोर के लिए MIT लाइसेंस प्राप्त, शून्य रनटाइम निर्भरता वाला ओपन-सोर्स ऑडिट टूलकिट है — जो डेवलपर्स, एजेंसियों, CI और AI एजेंट्स के लिए SEO, GEO (AI सर्च), Commerce JSON-LD और Agentic Commerce की जाँच करता है। इसके लिए [Bun](https://bun.sh) 1.3+ आवश्यक है।

> [!NOTE]
> **कोई मनमाना स्कोर नहीं।** हर निष्कर्ष में स्पष्ट स्थिति (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), सुधार का जिम्मेदार (`merchant`, `platform`, `shared`, `unknown`) और सटीक प्रमाण दिया जाता है।

npm पर उपलब्ध: [`@baskon/audit`](https://www.npmjs.com/package/@baskon/audit) · वेब टूल: [baskon.app/hi](https://baskon.app/hi)।

---

## त्वरित शुरुआत

```sh
bunx @baskon/audit check https://shop.example --path /products/example
bunx @baskon/audit html page.html --origin https://shop.example
bunx @baskon/audit robots robots.txt --path /products/example
bunx @baskon/audit llms llms.txt
bunx @baskon/audit feed merchant-feed.xml
bunx @baskon/audit compare offers.json
```

---

## एक इंजन, तीन सतहें और 4 नियम पैक (21 नियम)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/surfaces-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/surfaces-light.svg">
  <img alt="ब्राउज़र टूल, CLI/CI और रीड-ओनली MCP सर्वर के लिए एक ओपन इंजन" src="../../assets/surfaces-light.svg" width="100%">
</picture>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/packs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/packs-light.svg">
  <img alt="चार मॉड्यूलर नियम पैक: seo, geo, commerce और agentic" src="../../assets/packs-light.svg" width="100%">
</picture>

<br>

- **`seo` (7 नियम)**: HTTP उपलब्धता, `<title>` व मेटा विवरण, canonical/hreflang, noindex, `<h1>`, कच्चे HTML में टेक्स्ट (SSR), XML साइटमैप उत्पाद URL।
- **`geo` (5 नियम)**: 12 AI क्रॉलर के लिए `robots.txt`, `/llms.txt`, `/agents.md`, एंटिटी JSON-LD और उद्धृत करने योग्य उत्तर। ट्रेनिंग क्रॉलर को ब्लॉक करना मर्चेंट की पसंद है और इसे `gap` नहीं माना जाता।
- **`commerce` (7 नियम)**: `Product` JSON-LD, ऑफ़र फ़ील्ड, GTIN/MPN, दृश्य मूल्य मिलान, शिपिंग, रिटर्न नीति और GMC फ़ीड संगति।
- **`agentic` (2 नियम, info)**: `/.well-known/ucp` और रीड-ओनली `/.well-known/mcp`।

---

## CI, रीड-ओनली MCP सर्वर और सुरक्षा

GitHub Actions उदाहरण [`examples/github-action.yml`](../../examples/github-action.yml) में देखें। MCP सर्वर **8 रीड-ओनली टूल** प्रदान करता है (`audit_url`, `audit_html`, `audit_robots`, `audit_llms_txt`, `audit_feed`, `compare_offers`, `list_rules`, `get_registry`):

```sh
claude mcp add baskon-audit -- bunx @baskon/audit@0.1.2 mcp
```

- **सुरक्षा**: अधिकतम `15` GET (`>= 2` सेकंड अंतराल), `robots.txt` का पालन, `401`/`403`/`429`/`cf-mitigated` पर तुरंत रुकना, कार्ट/चेकआउट/खाते तक कभी न जाना, और Bun पर IP पिनिंग के साथ SSRF सुरक्षा।
- **विकास**: `bun install && bun run typecheck && bun test`। देखें [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md) और [MIT लाइसेंस](../../LICENSE)।
