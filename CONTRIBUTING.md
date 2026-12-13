# Contributing to `@baskon/audit`

Thanks for helping improve `@baskon/audit` — Baskon's open-source SEO, GEO, Commerce JSON-LD, and Agentic Commerce audit toolkit.

## Core Invariants

Every change must preserve these non-negotiable guarantees:

1. **Zero runtime dependencies**: `package.json` `"dependencies"` must remain `{}`.
2. **Evidence over scores**: Never introduce an arbitrary 0–100 overall score. Report explicit statuses (`pass`, `gap`, `unknown`, `blocked`, `unreachable`, `not_applicable`), fix owners, and exact evidence.
3. **Strictly read-only & polite**: Never spoof User-Agents, never bypass `robots.txt` or WAF `401`/`403`/`429`/`cf-mitigated` responses, never touch cart/checkout/order/account/payment paths, and preserve SSRF IP pinning.
4. **Never fabricate patch values**: Copy-ready patches may only populate observed values; unknowns must stay `<...>` placeholders.

## Local Setup & Verification

Requires [Bun](https://bun.sh) `>= 1.3.0`.

```sh
bun install
bun run typecheck
bun test
npm pack --dry-run
```

## Ways to Contribute

### 1. Open Registry updates (`registry/`)
- **AI crawlers (`registry/ai-bots.json`)**: Include vendor documentation proving the crawler's `User-Agent` token and purpose (`search`, `user_fetch`, `shopping`, or `training`).
- **Platform ownership (`registry/platforms.json`)**: Include verifiable documentation or screenshots showing current admin menus and root-file capabilities.
- **Rules (`registry/rules.json`)**: Clearly state the rule pack, severity, evidence source, and deterministic pass/gap/unknown conditions.

### 2. Translations (`docs/i18n/`)
Baskon supports 22 languages in `docs/i18n/README.<lang>.md`. Keep CLI commands, rule IDs, JSON keys, and code snippets unchanged in LTR while keeping prose natural and idiomatic.

### 3. Bug fixes & features (`src/` & `tests/`)
Add a focused regression test in `tests/audit.test.ts` reproducing the bug before or alongside your fix.

## Security Issues

Do **not** open a public issue for security vulnerabilities. Follow [SECURITY.md](./SECURITY.md) to report privately via GitHub Security Advisories.
