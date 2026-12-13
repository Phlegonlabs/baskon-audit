// Technical SEO pack.

import { isEmptySpaShell } from "../parsers/html.ts";
import type { AuditFinding } from "../types.ts";
import { type AuditContext, finding, pageLabel, type PageData, unavailable } from "./context.ts";

const HREFLANG_RE = /^(?:x-default|[a-z]{2,3}(?:-[a-z]{4})?(?:-(?:[a-z]{2}|[0-9]{3}))?)$/i;

/** Page checks share one rule: gap if any sampled page has a problem. */
function pageCheck(
  ctx: AuditContext,
  ruleId: string,
  field: string,
  inspect: (page: PageData) => { problem: string | null; note: string },
): AuditFinding {
  if (!ctx.pages.length) {
    return (
      unavailable(ctx, ruleId, "entry", field) ??
      finding(ctx, ruleId, "unknown", { field, observed: "No readable HTML page", httpStatus: ctx.resources.entry?.httpStatus ?? null })
    );
  }
  const results = ctx.pages.map((page) => ({ page, ...inspect(page) }));
  const bad = results.filter((r) => r.problem);
  const first = bad[0] ?? results[0]!;
  return finding(ctx, ruleId, bad.length ? "gap" : "pass", {
    field,
    url: first.page.url,
    httpStatus: first.page.httpStatus,
    observed: bad.length ? `${bad.length} of ${results.length} page(s): ${first.problem}` : first.note,
    samples: results.map((r) => `${pageLabel(r.page)}: ${r.problem ?? r.note}`),
  });
}

function reachability(ctx: AuditContext): AuditFinding {
  const id = "seo.http_reachability";
  const field = "HTTP status";
  if (ctx.mode !== "url") return finding(ctx, id, "not_applicable", { field, observed: "Offline input; no HTTP request was made" });
  const stop = unavailable(ctx, id, "entry", field);
  if (stop) return stop;
  const r = ctx.resources.entry!;
  const insecure = r.url?.startsWith("http://") ?? false;
  const ok = r.state === "ok" && !insecure;
  return finding(ctx, id, ok ? "pass" : "gap", {
    field,
    url: r.url,
    httpStatus: r.httpStatus,
    observed: `HTTP ${r.httpStatus}${insecure ? " over plain http (no TLS)" : ""}${r.reason ? `; ${r.reason}` : ""}`,
  });
}

function sitemapProducts(ctx: AuditContext): AuditFinding {
  const id = "seo.sitemap_products";
  const field = "sitemap <loc>";
  const stop = unavailable(ctx, id, "sitemap", field);
  if (stop) return stop;
  const r = ctx.resources.sitemap!;
  const info = ctx.sitemap;
  const base = { field, url: r.url, httpStatus: r.httpStatus };
  if (r.state === "missing" || !info?.isSitemap) {
    return finding(ctx, id, "gap", { ...base, observed: r.state === "missing" ? `No sitemap (HTTP ${r.httpStatus})` : "Response is not an XML sitemap" });
  }
  if (info.productUrls.length) {
    return finding(ctx, id, "pass", { ...base, observed: `${info.productUrls.length} product URL(s) out of ${info.total}`, samples: info.productUrls.slice(0, 5) });
  }
  // URLs that match no known product path, or an index whose child we did not read, prove nothing either way.
  if (info.total || info.isIndex) {
    return finding(ctx, id, "unknown", { ...base, observed: `${info.total} URL(s) read; none match a known product path pattern` });
  }
  return finding(ctx, id, "gap", { ...base, observed: "The sitemap lists no URLs" });
}

export function seoPack(ctx: AuditContext): AuditFinding[] {
  return [
    reachability(ctx),
    pageCheck(ctx, "seo.title_meta", "title, meta description", ({ doc }) => {
      const missing = [!doc.title && "title", !doc.metaDescription && "meta description"].filter(Boolean);
      return { problem: missing.length ? `missing ${missing.join(" and ")}` : null, note: `title "${(doc.title ?? "").slice(0, 90)}" (${doc.title?.length ?? 0} chars)` };
    }),
    pageCheck(ctx, "seo.canonical_hreflang", "link rel=canonical, hreflang", ({ doc, url }) => {
      const problems: string[] = [];
      const absolute = (href: string) => /^https?:\/\/[^/\s]/i.test(href);
      if (!doc.canonical) problems.push("no canonical link");
      else if (!absolute(doc.canonical)) problems.push("canonical is not an absolute URL");
      else if (url) {
        try {
          if (new URL(doc.canonical).host !== new URL(url).host) problems.push("canonical points to another host");
        } catch {
          problems.push("canonical is not a valid URL");
        }
      }
      const bad = doc.hreflang.filter((h) => !HREFLANG_RE.test(h.lang) || !absolute(h.href));
      if (bad.length) problems.push(`${bad.length} invalid hreflang entr${bad.length === 1 ? "y" : "ies"}`);
      return { problem: problems.join("; ") || null, note: `canonical ${doc.canonical}; ${doc.hreflang.length} hreflang` };
    }),
    pageCheck(ctx, "seo.meta_robots", "meta robots, X-Robots-Tag", ({ doc, xRobots }) => {
      const directives = [...doc.metaRobots, (xRobots ?? "").toLowerCase()].join(",").split(",");
      // "googlebot: noindex" counts; "max-image-preview:none" is a different directive.
      const off = directives.some((d) => /^(?:(?!max-)[a-z0-9_-]+\s*:\s*)?(?:noindex|none)$/.test(d.trim()));
      return { problem: off ? "noindex is set" : null, note: "no noindex directive" };
    }),
    pageCheck(ctx, "seo.heading_h1", "h1", ({ doc }) => ({
      problem: doc.h1.length ? null : "no <h1> text",
      note: `${doc.h1.length} h1: "${(doc.h1[0] ?? "").slice(0, 90)}"`,
    })),
    pageCheck(ctx, "seo.ssr_raw_html", "visible text in raw HTML", ({ doc }) => {
      const chars = doc.visibleText.length;
      const shell = isEmptySpaShell(doc);
      return {
        problem: shell ? `client-rendered shell: ${chars} characters of text without JavaScript` : chars < 50 ? `only ${chars} characters of text` : null,
        note: `${chars} characters of text without JavaScript`,
      };
    }),
    sitemapProducts(ctx),
  ];
}
