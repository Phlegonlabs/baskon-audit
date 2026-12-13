# Security Policy

## Scope and Read-Only Guarantee

`@baskon/audit` is designed to be strictly read-only:

- **SSRF defense**: Live checks only allow `http:`/`https:` to public hostnames on ports `80`, `443`, `8080`, and `8443`. IP literals, private/link-local/CGNAT/ULA/special-purpose ranges, credentials in URLs, and non-public DNS answers are refused. Every redirect hop is re-resolved and validated, and Bun sockets are pinned to the validated IP.
- **Politeness caps**: At most 15 GET requests per audit (redirects included), spaced at least 2 seconds apart, with a 180-second deadline. Never requests cart, checkout, order, account, admin, or payment paths, and stops immediately on `401`, `403`, `429`, or `cf-mitigated`.
- **Read-only MCP server**: Exposes 8 read-only tools only. Never accepts local file paths, never sends POST/PUT/DELETE requests, and never invokes external MCP tools or checkout operations.

## Reporting a Vulnerability

Please report security issues privately using [GitHub Security Advisories](https://github.com/Phlegonlabs/baskon-audit/security/advisories/new) rather than opening a public issue. Include a minimal reproduction, affected version, and expected vs. observed behavior.
