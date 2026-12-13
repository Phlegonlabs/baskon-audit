// Emerging and proposed agentic commerce discovery checks (UCP and read-only MCP).
// Discovery files are read with GET only; no protocol operation is ever invoked.

import type { AuditFinding } from "../types.ts";
import { type AuditContext, finding, looksLikeHtml, unavailable } from "./context.ts";

type JsonObject = Record<string, unknown>;

function parseObject(body: string): JsonObject | null {
  try {
    const v: unknown = JSON.parse(body);
    return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as JsonObject) : null;
  } catch {
    return null;
  }
}

function discovery(ctx: AuditContext, id: string, name: "ucp" | "mcp", path: string): AuditFinding {
  const stop = unavailable(ctx, id, name, path);
  if (stop) return stop;
  const r = ctx.resources[name]!;
  const json = r.state === "ok" && !looksLikeHtml(r) && parseObject(r.body) !== null;
  return finding(ctx, id, json ? "pass" : "gap", {
    field: path,
    url: r.url,
    httpStatus: r.httpStatus,
    observed: json ? "Valid JSON declaration (read only; no tool was called)" : r.state === "missing" ? `Not published (HTTP ${r.httpStatus})` : "Response is not a JSON object",
  });
}

export function agenticPack(ctx: AuditContext): AuditFinding[] {
  return [
    discovery(ctx, "agentic.ucp_profile", "ucp", "/.well-known/ucp"),
    discovery(ctx, "agentic.mcp_discovery", "mcp", "/.well-known/mcp"),
  ];
}
