// RFC 9309 robots.txt parser and evaluator. Linear time: wildcard matching uses
// indexOf, never a backtracking regex.

import { AI_BOTS, CHECKER_TOKENS, type RegistryBot } from "../registry.ts";

export { AI_BOTS, CHECKER_TOKENS };

export const MAX_ROBOTS_CHARS = 512_000;

export interface RobotsRule {
  directive: "allow" | "disallow";
  path: string;
  line: number;
}

export interface RobotsGroup {
  agents: string[];
  rules: RobotsRule[];
  crawlDelay: number | null;
}

export interface ParsedRobots {
  groups: RobotsGroup[];
  sitemaps: string[];
}

export type RobotsVerdict = "allowed" | "blocked" | "default";

export interface RobotsEvaluation {
  verdict: RobotsVerdict;
  rule: RobotsRule | null;
  matchedGroup: string | null;
  crawlDelay: number | null;
}

export interface BotMatrixRow extends RobotsEvaluation {
  bot: string;
  vendor: string;
  purpose: RegistryBot["purpose"];
  path: string;
}

export function parseRobots(text: string): ParsedRobots {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let current: RobotsGroup | null = null;
  let lastWasAgent = false;

  const lines = (text ?? "").slice(0, MAX_ROBOTS_CHARS).replace(/^\ufeff/, "").split(/\r\n|\r|\n/);
  for (let idx = 0; idx < lines.length; idx++) {
    const raw = lines[idx]!;
    const hash = raw.indexOf("#");
    const line = (hash === -1 ? raw : raw.slice(0, hash)).trim();
    const colon = line.indexOf(":");
    if (colon <= 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();

    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [], crawlDelay: null };
        groups.push(current);
      }
      current.agents.push((value.split(/[\s/]/)[0] ?? "").toLowerCase());
      lastWasAgent = true;
      continue;
    }
    if (key === "sitemap") {
      if (value && sitemaps.length < 50) sitemaps.push(value.slice(0, 500));
      continue; // sitemap lines do not end a user-agent run
    }
    lastWasAgent = false;
    if (!current) continue;
    if (key === "allow" || key === "disallow") {
      // An empty Disallow means "allow everything" and adds no rule.
      if (value) current.rules.push({ directive: key, path: value.slice(0, 500), line: idx + 1 });
    } else if (key === "crawl-delay") {
      const n = Number(value);
      if (value && Number.isFinite(n) && n >= 0) current.crawlDelay = n;
    }
  }
  return { groups, sitemaps };
}

function isUnreservedByte(code: number): boolean {
  return (
    (code >= 0x41 && code <= 0x5a) || // A-Z
    (code >= 0x61 && code <= 0x7a) || // a-z
    (code >= 0x30 && code <= 0x39) || // 0-9
    code === 0x2d || // -
    code === 0x2e || // .
    code === 0x5f || // _
    code === 0x7e // ~
  );
}

/**
 * RFC 9309 §2.2.2 normalization: decode percent-encoded unreserved ASCII bytes
 * so /%70rivate equals /private, while keeping reserved and non-ASCII escapes
 * uppercase percent-encoded (preserving literal %2F, %2A, %24, etc.).
 */
function normalizePercent(s: string): string {
  return s.replace(/%([0-9a-f]{2})/gi, (_, hex: string) => {
    const code = parseInt(hex, 16);
    return isUnreservedByte(code) ? String.fromCharCode(code) : `%${hex.toUpperCase()}`;
  });
}

function matchRobotsPattern(pattern: string, target: string): boolean {
  const anchored = pattern.endsWith("$");
  const parts = normalizePercent(anchored ? pattern.slice(0, -1) : pattern).split("*");
  const first = parts[0]!;
  if (parts.length === 1) return anchored ? target === first : target.startsWith(first);
  if (!target.startsWith(first)) return false;
  let pos = first.length;
  for (let i = 1; i < parts.length - 1; i++) {
    const seg = parts[i]!;
    if (!seg) continue;
    const found = target.indexOf(seg, pos);
    if (found === -1) return false;
    pos = found + seg.length;
  }
  const tail = parts[parts.length - 1]!;
  if (tail === "") return true;
  if (anchored) return target.length - pos >= tail.length && target.endsWith(tail);
  return target.indexOf(tail, pos) !== -1;
}

function selectGroups(robots: ParsedRobots, tokens: readonly string[]): { groups: RobotsGroup[]; matched: string | null } {
  for (const token of [...tokens, "*"]) {
    const t = token.toLowerCase();
    const hit = robots.groups.filter((g) => g.agents.includes(t));
    if (hit.length) return { groups: hit, matched: t };
  }
  return { groups: [], matched: null };
}

/**
 * Evaluates one path for a crawler. Longest matching rule wins; on a tie Allow
 * wins. "default" means no rule matched, which RFC 9309 treats as allowed.
 */
export function evaluateRobots(robots: ParsedRobots, tokens: string | readonly string[], path: string): RobotsEvaluation {
  const { groups, matched } = selectGroups(robots, typeof tokens === "string" ? [tokens] : tokens);
  const crawlDelay = groups.find((g) => g.crawlDelay !== null)?.crawlDelay ?? null;
  const target = normalizePercent(path || "/");
  if (target === "/robots.txt") return { verdict: "allowed", rule: null, matchedGroup: matched, crawlDelay };

  let best: RobotsRule | null = null;
  let bestLen = -1;
  for (const group of groups) {
    for (const rule of group.rules) {
      if (!matchRobotsPattern(rule.path, target)) continue;
      const len = normalizePercent(rule.path).length;
      if (
        !best ||
        len > bestLen ||
        (len === bestLen && rule.directive === "allow" && best.directive === "disallow")
      ) {
        best = rule;
        bestLen = len;
      }
    }
  }
  if (!best) return { verdict: "default", rule: null, matchedGroup: matched, crawlDelay };
  return { verdict: best.directive === "allow" ? "allowed" : "blocked", rule: best, matchedGroup: matched, crawlDelay };
}

/** The matrix of every registry bot for one representative path. */
export function evaluateAiBots(robots: ParsedRobots | null, path = "/"): BotMatrixRow[] {
  return AI_BOTS.map((bot) => {
    const ev: RobotsEvaluation = robots
      ? evaluateRobots(robots, bot.token, path)
      : { verdict: "default", rule: null, matchedGroup: null, crawlDelay: null };
    return { bot: bot.name, vendor: bot.vendor, purpose: bot.purpose, path, ...ev };
  });
}
