// What a pack can see, and the one place findings are built. Live and offline
// audits fill the same context, so both run identical checks.

import type { FeedParseResult } from "../parsers/feed.ts";
import type { HtmlDocument } from "../parsers/html.ts";
import type { ParsedRobots } from "../parsers/robots.ts";
import { fixFor, getPlatform, getRule } from "../registry.ts";
import type { AuditFinding, AuditMode, FindingStatus, FixOwner, Platform } from "../types.ts";

/** `missing` is an ordinary 4xx; `blocked` is a firewall, rate limit or robots.txt stop. */
export type ResourceState = "ok" | "missing" | "blocked" | "unreachable" | "skipped";

export interface Resource {
  state: ResourceState;
  url: string | null;
  httpStatus: number | null;
  body: string;
  headers: Headers | null;
  reason: string | null;
}

export interface PageData {
  url: string | null;
  httpStatus: number | null;
  doc: HtmlDocument;
  xRobots: string | null;
  productExpected: boolean;
}

export type ResourceName = "robots" | "entry" | "sitemap" | "llms" | "llmsFull" | "agents" | "ucp" | "mcp";

export interface AuditContext {
  mode: AuditMode;
  checkedAt: string;
  origin: string | null;
  platform: Platform;
  /** Absent entries mean the input for this check was never supplied or requested. */
  resources: Partial<Record<ResourceName, Resource>>;
  productFetches: Resource[];
  pages: PageData[];
  parsedRobots: ParsedRobots | null;
  sitemap: { isSitemap: boolean; isIndex: boolean; total: number; productUrls: string[] } | null;
  feed: FeedParseResult | null;
  /** Path the robots.txt matrix is evaluated against. */
  productPath: string;
}

const CONTROL_RE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]+/g;

/** Single-lines and clips text that came from the audited store. */
export function clean(value: string, max = 200): string {
  const v = value.slice(0, max * 4).replace(CONTROL_RE, " ").replace(/\s+/g, " ").trim();
  return v.length > max ? `${v.slice(0, max - 1)}…` : v;
}

export interface EvidenceInput {
  observed: string;
  url?: string | null;
  httpStatus?: number | null;
  field?: string | null;
  samples?: string[];
}

const DETAIL: Partial<Record<FindingStatus, string>> = {
  unknown: "Not enough evidence to judge, so this is reported as unknown rather than guessed.",
  blocked: "A firewall, rate limit or robots.txt stopped the audit here. It did not retry or change identity.",
  unreachable: "The store did not answer, so this could not be checked.",
  not_applicable: "This check does not apply to the audited input.",
};

export function finding(ctx: AuditContext, ruleId: string, status: FindingStatus, evidence: EvidenceInput): AuditFinding {
  const rule = getRule(ruleId);
  const ownership = getPlatform(ctx.platform).ownership;
  let owner: FixOwner = "unknown";
  if (status === "pass" || status === "gap") {
    const areaOwner = rule.ownershipArea ? ownership[rule.ownershipArea] : undefined;
    owner = areaOwner === "platform" || areaOwner === "shared" ? areaOwner : rule.defaultOwner;
  } else if (status === "blocked") {
    owner = ownership.edge;
  }
  return {
    id: rule.id,
    pack: rule.pack,
    title: rule.title,
    status,
    severity: rule.severity,
    owner,
    detail: DETAIL[status] ?? (status === "gap" ? fixFor(rule, ctx.mode) : rule.description),
    evidence: {
      observed: clean(evidence.observed, 600),
      url: evidence.url ? clean(evidence.url, 500) : null,
      httpStatus: evidence.httpStatus ?? null,
      field: evidence.field ?? null,
      ...(evidence.samples?.length ? { samples: evidence.samples.slice(0, 20).map((s) => clean(s, 240)) } : {}),
      checkedAt: ctx.checkedAt,
    },
  };
}

/**
 * The finding for a resource that cannot be judged, or null when the caller
 * should evaluate it (`ok` or `missing`).
 */
export function unavailable(ctx: AuditContext, ruleId: string, name: ResourceName, field: string): AuditFinding | null {
  const r = ctx.resources[name];
  if (!r) return finding(ctx, ruleId, "unknown", { field, observed: `Not checked: ${ctx.mode} mode was not given this input` });
  if (r.state === "ok" || r.state === "missing") return null;
  return finding(ctx, ruleId, r.state === "skipped" ? "unknown" : r.state, {
    field,
    url: r.url,
    httpStatus: r.httpStatus,
    observed: r.reason ?? `HTTP ${r.httpStatus ?? "no response"}`,
  });
}

export function looksLikeHtml(r: Resource): boolean {
  if (/text\/html/i.test(r.headers?.get("content-type") ?? "")) return true;
  return /^\s*<(?:!doctype\s+html|html|head|body)\b/i.test(r.body.slice(0, 500));
}

/** A web page where a Markdown file belongs. BigCommerce can only publish Markdown as text/html, so its title decides. */
export const isPageNotMarkdown = (r: Resource): boolean => looksLikeHtml(r) && !/^\s*#\s/.test(r.body);

/** "/products/x" style label for evidence rows. */
export function pageLabel(page: PageData): string {
  if (!page.url) return "input";
  try {
    return new URL(page.url).pathname;
  } catch {
    return page.url;
  }
}
