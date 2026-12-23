// Typed access to the Open Registry JSON files. The JSON is the single source of
// truth; this module only adds types. No Node APIs, so it also bundles for the web.

import aiBotsJson from "../registry/ai-bots.json";
import agenticProtocolsJson from "../registry/agentic-protocols.json";
import platformsJson from "../registry/platforms.json";
import rulesJson from "../registry/rules.json";
import type { AuditMode, FixOwner, Platform, RulePackId, Severity } from "./types.ts";

export type BotPurpose = "search" | "user_fetch" | "training" | "shopping";

export interface RegistryBot {
  name: string;
  token: string;
  vendor: string;
  purpose: BotPurpose;
  recommendedAccess: "allow" | "owner_choice";
  notes: string;
}

export type OwnershipArea = "robots" | "root_files" | "edge" | "product_schema" | "protocol";

export interface RegistryPlatform {
  id: Platform;
  productPaths: string[];
  ownership: Record<OwnershipArea, FixOwner>;
  /** `jsonld` is where the store's shipping and returns go, `productData` how missing product data gets back on the page. A line break in them starts what only some stores need. */
  editLocations: { robotsTxt: string; llmsTxt: string; jsonld: string; productData: string };
  wafNotes: string;
}

export interface RegistryRule {
  id: string;
  pack: RulePackId;
  title: string;
  description: string;
  defaultOwner: FixOwner;
  ownershipArea?: OwnershipArea;
  severity: Severity;
  fix: string;
  /** The fix for a gap in a feed, where that is another one. */
  feedFix?: string;
}

export interface AgenticProtocolsReference {
  schema: string;
  name: string;
  version: string;
  discoveryFiles: Array<{ path: string; purpose: string; requirement: "required" | "recommended" | "optional"; ruleId: string }>;
  recommendedChecks: string[];
  readOnlyPolicy: {
    methods: string[];
    maxRequestsPerAudit: number;
    minSpacingMs: number;
    respectsRobotsTxt: boolean;
    stopsOnFirewall: boolean;
    neverRequests: string[];
    neverCalls: string[];
  };
}

export const AI_BOTS = aiBotsJson.bots as readonly RegistryBot[];
/** Product tokens the checker itself answers to in robots.txt. */
export const CHECKER_TOKENS: readonly string[] = aiBotsJson.checkerTokens;
export const PLATFORMS = platformsJson.platforms as unknown as readonly RegistryPlatform[];
export const RULES = rulesJson.rules as unknown as readonly RegistryRule[];
export const AGENTIC_PROTOCOLS = agenticProtocolsJson as unknown as AgenticProtocolsReference;
export const RULE_PACKS: readonly RulePackId[] = ["seo", "geo", "commerce", "agentic"];

const RULE_BY_ID = new Map(RULES.map((r) => [r.id, r]));
const PLATFORM_BY_ID = new Map(PLATFORMS.map((p) => [p.id, p]));

export function getRule(id: string): RegistryRule {
  const rule = RULE_BY_ID.get(id);
  if (!rule) throw new Error(`unknown rule id: ${id}`);
  return rule;
}

/** What to do about a gap, in the kind of input that was audited. */
export const fixFor = (rule: RegistryRule, mode: AuditMode): string => (mode === "feed" && rule.feedFix) || rule.fix;

export function getPlatform(id: Platform): RegistryPlatform {
  return PLATFORM_BY_ID.get(id) ?? PLATFORM_BY_ID.get("Custom")!;
}

export function listRules(packs: readonly RulePackId[] = RULE_PACKS): RegistryRule[] {
  return RULES.filter((r) => packs.includes(r.pack));
}

/** Everything a consumer needs to render or reuse Baskon's open registry. */
export function baskonRegistry() {
  return { protocols: AGENTIC_PROTOCOLS, bots: AI_BOTS, platforms: PLATFORMS, rules: RULES };
}
