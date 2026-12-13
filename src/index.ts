// Public library API of @baskon/audit.

export * from "./types.ts";
export * from "./registry.ts";
export { compareOffers, type OfferComparison, type OfferInput, type OfferSource } from "./compare.ts";
export {
  AuditInputError,
  auditFeed,
  auditHtml,
  auditLlmsTxt,
  auditRobots,
  auditUrl,
  isForbiddenUrl,
  MAX_REQUESTS,
  MIN_SPACING_MS,
  USER_AGENT,
  VERSION,
} from "./engine.ts";
export { formatJson, formatMarkdown, formatReport, formatSarif, formatTable, REPORT_FORMATS, type ReportFormat } from "./formatters.ts";
export { buildJsonLdPatch, buildLlmsTxtPatch, buildPatches, buildRobotsTxtPatch, type PatchInput } from "./patches.ts";
export { parseFeed, type FeedRow } from "./parsers/feed.ts";
export { parseHtml, parseSitemap, type HtmlDocument } from "./parsers/html.ts";
export { llmsProblems, parseLlmsTxt } from "./parsers/llms.ts";
export { evaluateAiBots, evaluateRobots, parseRobots, type ParsedRobots } from "./parsers/robots.ts";
export {
  isPublicIp,
  safeFetchResolved,
  UnsafeUrlError,
  validateAndNormalizeStoreUrl,
  type DnsResolver,
  type SafeFetcher,
} from "./parsers/ssrf.ts";
