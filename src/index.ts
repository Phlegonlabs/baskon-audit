// Public library API of @baskon/audit.

export * from "./types.ts";
export * from "./registry.ts";
export {
  compareOffers,
  type FieldStatus,
  type OfferComparison,
  type OfferInput,
  type OfferSource,
} from "./compare.ts";
export {
  AuditInputError,
  auditFeed,
  auditHtml,
  auditLlmsTxt,
  auditRobots,
  auditUrl,
  checkPacks,
  isForbiddenUrl,
  MAX_REQUESTS,
  MIN_SPACING_MS,
  USER_AGENT,
  VERSION,
} from "./engine.ts";
export {
  formatJson,
  formatMarkdown,
  formatReport,
  formatSarif,
  formatTable,
  REPORT_FORMATS,
  type ReportFormat,
} from "./formatters.ts";
export {
  buildJsonLdPatch,
  buildLlmsTxtPatch,
  buildPatches,
  buildRobotsTxtPatch,
  escapeForScript,
  type PatchInput,
} from "./patches.ts";
export { agenticPack } from "./packs/agentic.ts";
export { commercePack, productDataOf } from "./packs/commerce.ts";
export {
  type AuditContext,
  type EvidenceInput,
  type PageData,
  type Resource,
  type ResourceName,
  type ResourceState,
} from "./packs/context.ts";
export { geoPack } from "./packs/geo.ts";
export { seoPack } from "./packs/seo.ts";
export {
  MAX_FEED_CHARS,
  MAX_FEED_ROWS,
  parseDelimited,
  parseFeed,
  splitPrice,
  type FeedParseResult,
  type FeedRow,
} from "./parsers/feed.ts";
export {
  comparePrice,
  detectPlatform,
  evaluateProduct,
  extractVisiblePrices,
  findProductNodes,
  findStorePolicies,
  findUnfilledTerms,
  hasBlank,
  isEmptySpaShell,
  isoCode,
  isProductPath,
  jsonLdNodes,
  linkedData,
  MAX_HTML_CHARS,
  parseHtml,
  parseSitemap,
  plainAmount,
  priceText,
  productLinks,
  readProduct,
  schemaTypes,
  type HtmlDocument,
  type JsonLdBlock,
  type LinkedData,
  type PriceAlignment,
  type ProductObservation,
  type StorePolicies,
  type VisiblePrice,
} from "./parsers/html.ts";
export {
  llmsProblems,
  MAX_LLMS_CHARS,
  parseLlmsTxt,
  type LlmsLink,
  type ParsedLlms,
} from "./parsers/llms.ts";
export {
  asciiLower,
  decodeEntities,
  tokenize,
  type Token,
} from "./parsers/markup.ts";
export {
  evaluateAiBots,
  evaluateRobots,
  MAX_ROBOTS_CHARS,
  parseRobots,
  type BotMatrixRow,
  type ParsedRobots,
  type RobotsEvaluation,
  type RobotsGroup,
  type RobotsRule,
  type RobotsVerdict,
} from "./parsers/robots.ts";
export {
  defaultDnsResolver,
  defaultSafeFetcher,
  isPublicIp,
  readTextCapped,
  resolvePublicIp,
  resolvePublicIps,
  safeFetchResolved,
  UnsafeUrlError,
  validateAndNormalizeStoreUrl,
  type DnsResolver,
  type NormalizedStoreUrl,
  type SafeFetcher,
  type SafeFetchOptions,
  type SafeFetchRequest,
  type SafeFetchResult,
} from "./parsers/ssrf.ts";
