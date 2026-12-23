// GEO / AI search pack.

import { schemaTypes } from "../parsers/html.ts";
import { llmsProblems, parseLlmsTxt } from "../parsers/llms.ts";
import { evaluateAiBots } from "../parsers/robots.ts";
import type { AuditFinding } from "../types.ts";
import { type AuditContext, finding, isPageNotMarkdown, pageLabel, unavailable } from "./context.ts";

const ENTITY_TYPES = new Set([
  "Organization", "OnlineStore", "Store", "LocalBusiness", "Corporation", "FAQPage", "HowTo", "TechArticle", "BreadcrumbList",
]);

function robotsAiBots(ctx: AuditContext): AuditFinding {
  const id = "geo.robots_ai_bots";
  const field = "robots.txt";
  const stop = unavailable(ctx, id, "robots", field);
  if (stop) return stop;
  const r = ctx.resources.robots!;
  const base = { field, url: r.url, httpStatus: r.httpStatus };
  if (r.state === "missing" || !ctx.parsedRobots) {
    return finding(ctx, id, "pass", { ...base, observed: `No robots.txt (HTTP ${r.httpStatus}); every crawler is allowed by default` });
  }
  const rows = evaluateAiBots(ctx.parsedRobots, ctx.productPath);
  const blocked = rows.filter((b) => b.verdict === "blocked");
  const shopping = blocked.filter((b) => b.purpose !== "training");
  const training = blocked.filter((b) => b.purpose === "training");
  const list = (items: typeof rows) => items.map((b) => `${b.bot} (line ${b.rule?.line})`).join(", ");
  return finding(ctx, id, shopping.length ? "gap" : "pass", {
    ...base,
    observed:
      `${rows.length - blocked.length} of ${rows.length} AI crawlers allowed on ${ctx.productPath}` +
      (shopping.length ? `; blocked search/shopping agents: ${list(shopping)}` : "") +
      (training.length ? `; blocked training crawlers (your choice): ${list(training)}` : ""),
    samples: rows.map((b) => `${b.bot} [${b.purpose}]: ${b.verdict}${b.rule ? ` by ${b.rule.directive}: ${b.rule.path} (line ${b.rule.line})` : ""}`),
  });
}

function llmsTxt(ctx: AuditContext): AuditFinding {
  const id = "geo.llms_txt";
  const field = "/llms.txt";
  const stop = unavailable(ctx, id, "llms", field);
  if (stop) return stop;
  const r = ctx.resources.llms!;
  const base = { field, url: r.url, httpStatus: r.httpStatus };
  if (r.state === "missing") return finding(ctx, id, "gap", { ...base, observed: `No llms.txt (HTTP ${r.httpStatus})` });
  if (isPageNotMarkdown(r)) return finding(ctx, id, "gap", { ...base, observed: "An HTML page was served instead of a text file" });
  const parsed = parseLlmsTxt(r.body);
  const problems = llmsProblems(parsed);
  const coverage = [
    ["summary", parsed.summary !== null],
    ["sitemap", parsed.coversSitemap],
    ["shipping", parsed.coversShipping],
    ["returns", parsed.coversReturns],
    ["privacy", parsed.coversPrivacy],
  ] as const;
  const absent = coverage.filter(([, has]) => !has).map(([name]) => name);
  const full = ctx.resources.llmsFull;
  return finding(ctx, id, problems.length ? "gap" : "pass", {
    ...base,
    observed:
      (problems.length ? problems.join("; ") : `${parsed.sections.length} section(s), ${parsed.links.length} link(s)`) +
      (absent.length ? `; not mentioned (recommended): ${absent.join(", ")}` : "") +
      (full ? `; llms-full.txt ${full.state === "ok" && !isPageNotMarkdown(full) ? "present" : "not found"}` : ""),
    samples: [...parsed.insecureLinks.map((l) => `line ${l.line}: ${l.url}`), ...parsed.duplicateUrls.map((u) => `duplicate: ${u}`)],
  });
}

function agentsMd(ctx: AuditContext): AuditFinding {
  const id = "geo.agents_md";
  const field = "/agents.md";
  const stop = unavailable(ctx, id, "agents", field);
  if (stop) return stop;
  const r = ctx.resources.agents!;
  const ok = r.state === "ok" && !isPageNotMarkdown(r) && r.body.trim().length > 0;
  return finding(ctx, id, ok ? "pass" : "gap", {
    field,
    url: r.url,
    httpStatus: r.httpStatus,
    observed: ok ? "agents.md is published" : "No agents.md text file",
  });
}

function entitySchema(ctx: AuditContext): AuditFinding {
  const id = "geo.entity_schema";
  const field = "JSON-LD @type";
  if (!ctx.pages.length) {
    return unavailable(ctx, id, "entry", field) ?? finding(ctx, id, "unknown", { field, observed: "No readable HTML page" });
  }
  const blocks = ctx.pages.flatMap((p) => p.doc.jsonLd);
  const types = schemaTypes(blocks);
  const entities = types.filter((t) => ENTITY_TYPES.has(t));
  const invalid = blocks.filter((b) => !b.ok).length;
  return finding(ctx, id, entities.length ? "pass" : "gap", {
    field,
    url: ctx.pages[0]!.url,
    observed: `${entities.length ? `Found ${entities.join(", ")}` : "No organization or page-type entity"}${invalid ? `; ${invalid} invalid JSON-LD block(s)` : ""}`,
    samples: types,
  });
}

function answerExtractability(ctx: AuditContext): AuditFinding {
  const id = "geo.answer_extractability";
  const field = "h1, meta description, paragraphs";
  if (!ctx.pages.length) {
    return unavailable(ctx, id, "entry", field) ?? finding(ctx, id, "unknown", { field, observed: "No readable HTML page" });
  }
  const results = ctx.pages.map((page) => {
    const { doc } = page;
    const missing = [
      !doc.h1.length && "heading",
      !doc.metaDescription && "description",
      !doc.paragraphs.some((p) => p.length >= 40 && p.length <= 600) && "a 40-600 character paragraph",
    ].filter(Boolean);
    return { page, missing };
  });
  const good = results.find((r) => !r.missing.length);
  return finding(ctx, id, good ? "pass" : "gap", {
    field,
    url: (good ?? results[0]!).page.url,
    observed: good ? "A heading, description and quotable paragraph are in the raw HTML" : `Missing ${results[0]!.missing.join(", ")}`,
    samples: results.map((r) => `${pageLabel(r.page)}: ${r.missing.length ? `missing ${r.missing.join(", ")}` : "ok"}`),
  });
}

export function geoPack(ctx: AuditContext): AuditFinding[] {
  return [robotsAiBots(ctx), llmsTxt(ctx), agentsMd(ctx), entitySchema(ctx), answerExtractability(ctx)];
}
