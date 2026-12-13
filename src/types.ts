// Evidence-first report model. There is deliberately no overall score: every
// finding states what was observed, so a reader can check it.

import type { DnsResolver, SafeFetcher } from "./parsers/ssrf.ts";

export type RulePackId = "seo" | "geo" | "commerce" | "agentic";

export type FindingStatus = "pass" | "gap" | "unknown" | "blocked" | "unreachable" | "not_applicable";

export type FixOwner = "merchant" | "platform" | "shared" | "unknown";

export type Severity = "error" | "warning" | "info";

export type AuditMode = "url" | "html" | "feed" | "robots" | "llms";

export type Platform =
  | "Shopify"
  | "SHOPLINE"
  | "WooCommerce"
  | "CYBERBIZ"
  | "91APP"
  | "Wix"
  | "Squarespace"
  | "BigCommerce"
  | "Custom";

export interface AuditEvidence {
  /** Text taken from the audited store is untrusted data. It is single-lined and clipped. */
  observed: string;
  url: string | null;
  httpStatus: number | null;
  field: string | null;
  samples?: string[];
  checkedAt: string;
}

export interface AuditFinding {
  id: string;
  pack: RulePackId;
  title: string;
  status: FindingStatus;
  severity: Severity;
  owner: FixOwner;
  /** Our own explanation and next step. Never contains text from the audited store. */
  detail: string;
  evidence: AuditEvidence;
}

export interface AuditPatches {
  jsonld: string;
  robotsTxt: string;
  llmsTxt: string;
  where: { platform: Platform; jsonld: string; robotsTxt: string; llmsTxt: string };
}

export interface AuditRequestLog {
  url: string;
  httpStatus: number | null;
  note: string | null;
}

export type AuditRunStatus = "complete" | "partial" | "blocked" | "unreachable";

export type StatusCounts = Record<FindingStatus, number>;

export interface AuditReport {
  schema: "baskon-audit-report/0.1";
  tool: { name: "@baskon/audit"; version: string };
  mode: AuditMode;
  /** URL or file that was audited. */
  target: string | null;
  origin: string | null;
  platform: Platform;
  checkedAt: string;
  status: AuditRunStatus;
  packs: RulePackId[];
  counts: StatusCounts;
  findings: AuditFinding[];
  patches: AuditPatches;
  /** Every GET the live audit made, in order. Empty for offline audits. */
  requests: AuditRequestLog[];
  notes: string[];
}

export interface AuditOptions {
  packs?: RulePackId[];
  /** Store origin for offline audits, e.g. https://shop.example */
  origin?: string;
  /** A product path such as /products/example. */
  path?: string;
  /** Label used as the report target for offline audits, usually a file path. */
  target?: string;
  /** Product feed to cross-check against page data. */
  feed?: string;
  checkedAt?: string;
  /** Live audit only. Test seams and politeness limits (which can only be made stricter). */
  resolver?: DnsResolver;
  fetcher?: SafeFetcher;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  maxRequests?: number;
  minSpacingMs?: number;
  /** Optional abort signal to cancel a live audit early. */
  signal?: AbortSignal;
}
