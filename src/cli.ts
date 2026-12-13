#!/usr/bin/env bun
// Command line interface. Exit codes: 0 ok, 1 --fail-on matched, 2 bad
// arguments or input, 3 refused URL or internal error.

import { resolve } from "node:path";
import { compareOffers } from "./compare.ts";
import { AuditInputError, auditFeed, auditHtml, auditLlmsTxt, auditRobots, auditUrl, checkPacks, VERSION } from "./engine.ts";
import { formatReport, REPORT_FORMATS, type ReportFormat } from "./formatters.ts";
import { MAX_FEED_CHARS } from "./parsers/feed.ts";
import { UnsafeUrlError } from "./parsers/ssrf.ts";
import { listRules } from "./registry.ts";
import type { AuditOptions, AuditReport, RulePackId } from "./types.ts";

export const HELP = `baskon-audit ${VERSION} - store SEO, GEO, Commerce and Agentic Commerce audit

Usage: baskon-audit <command> [options]

Commands:
  check <url>      Audit a live store (polite: <=15 GETs, >=2 s apart, robots.txt respected)
  html <file>      Audit a saved HTML page (offline)
  feed <file>      Audit a Merchant Center XML, CSV or TSV feed (offline)
  robots <file>    Evaluate a robots.txt for AI crawlers (offline)
  llms <file>      Validate an llms.txt (offline)
  compare <file>   Compare {"page":{},"schema":{},"feed":{}} offers from a JSON file
  rules            List the rule catalog
  mcp              Start the read-only MCP server on stdio

Options:
  --packs <list>          seo,geo,commerce,agentic (default: all)
  --format <name>         table (default), json, markdown, sarif
  --path <path>           Product path, e.g. /products/example
  --origin <url>          Store origin for offline audits
  --fail-on <level>       gap or blocked: exit 1 on such a finding (info-severity rules never fail)
  --sarif-out <file>      Also write SARIF from the same run
  --markdown-out <file>   Also write the Markdown brief from the same run
  -h, --help              Show this help
  -v, --version           Show the version
`;

const VALUE_FLAGS = ["packs", "format", "path", "origin", "fail-on", "sarif-out", "markdown-out"] as const;
type Flag = (typeof VALUE_FLAGS)[number];

export interface CliIo {
  out: (text: string) => void;
  err: (text: string) => void;
  /** Live-audit seams for tests. */
  auditOptions?: Pick<AuditOptions, "resolver" | "fetcher" | "sleep" | "now">;
}

const defaultIo: CliIo = {
  out: (text) => void process.stdout.write(`${text}\n`),
  err: (text) => void process.stderr.write(`${text}\n`),
};

function parseArgs(argv: string[]): { positionals: string[]; flags: Partial<Record<Flag, string>>; help: boolean; version: boolean } {
  const positionals: string[] = [];
  const flags: Partial<Record<Flag, string>> = {};
  let help = false;
  let version = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "--help" || arg === "-h") help = true;
    else if (arg === "--version" || arg === "-v") version = true;
    else if (arg.startsWith("-") && arg.length > 1) {
      const eq = arg.indexOf("=");
      const name = arg.slice(2, eq === -1 ? undefined : eq) as Flag;
      if (!arg.startsWith("--") || !VALUE_FLAGS.includes(name)) throw new AuditInputError(`unknown option: ${arg}`);
      const value = eq === -1 ? argv[++i] : arg.slice(eq + 1);
      if (!value || (eq === -1 && value.startsWith("--"))) throw new AuditInputError(`option --${name} needs a value`);
      flags[name] = value;
    } else positionals.push(arg);
  }
  return { positionals, flags, help, version };
}

async function readInput(path: string): Promise<string> {
  const file = Bun.file(path);
  if (!(await file.exists())) throw new AuditInputError(`file not found: ${path}`);
  if (file.size > MAX_FEED_CHARS) throw new AuditInputError(`file is larger than ${MAX_FEED_CHARS / 1_000_000} MB: ${path}`);
  // Stream with a hard byte cap so FIFOs or special files reporting size 0 cannot read unbounded.
  const reader = file.stream().getReader();
  const decoder = new TextDecoder("utf-8");
  let out = "";
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      total += value.byteLength;
      if (total > MAX_FEED_CHARS) {
        await reader.cancel().catch(() => {});
        throw new AuditInputError(`file is larger than ${MAX_FEED_CHARS / 1_000_000} MB: ${path}`);
      }
      out += decoder.decode(value, { stream: true });
    }
    return out + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

function failed(report: AuditReport, failOn: string): boolean {
  const statuses = failOn === "gap" ? ["gap", "blocked", "unreachable"] : ["blocked", "unreachable"];
  return report.findings.some((f) => f.severity !== "info" && statuses.includes(f.status));
}

export async function runCli(argv: string[], io: CliIo = defaultIo): Promise<number> {
  try {
    const { positionals, flags, help, version } = parseArgs(argv);
    const [command, operand, ...rest] = positionals;
    if (version) {
      io.out(VERSION);
      return 0;
    }
    if (help || command === "help") {
      io.out(HELP);
      return 0;
    }
    if (!command) {
      io.err(HELP);
      return 2;
    }

    const format = (flags.format ?? "table") as ReportFormat;
    if (!REPORT_FORMATS.includes(format)) throw new AuditInputError(`unknown format: ${format}; use ${REPORT_FORMATS.join(", ")}`);
    const failOn = flags["fail-on"];
    if (failOn !== undefined && failOn !== "gap" && failOn !== "blocked") throw new AuditInputError("--fail-on takes gap or blocked");
    const packs = flags.packs?.split(",").map((p) => p.trim()).filter(Boolean) as RulePackId[] | undefined;
    const needsOperand = !["rules", "mcp"].includes(command);
    if (rest.length || (!needsOperand && operand !== undefined)) throw new AuditInputError("too many arguments");

    if (command === "mcp") {
      const { serveStdio } = await import("./mcp.ts");
      serveStdio();
      return 0;
    }
    if (command === "rules") {
      for (const badFlag of ["path", "origin", "fail-on", "sarif-out", "markdown-out"] as const) {
        if (flags[badFlag] !== undefined) throw new AuditInputError(`--${badFlag} is not supported with rules`);
      }
      const checkedPacks = checkPacks(packs);
      const rules = listRules(checkedPacks);
      if (format === "json") io.out(JSON.stringify(rules, null, 2));
      else if (format === "markdown") io.out(rules.map((r) => `- \`${r.id}\` (${r.severity}): ${r.title}. ${r.description}`).join("\n"));
      else if (format === "table") io.out(rules.map((r) => `${r.id.padEnd(32)} ${r.severity.padEnd(8)} ${r.title}`).join("\n"));
      else throw new AuditInputError("rules supports table, json and markdown");
      return 0;
    }
    if (!["check", "html", "feed", "robots", "llms", "compare"].includes(command)) throw new AuditInputError(`unknown command: ${command}`);
    if (!operand) throw new AuditInputError(`${command} needs ${command === "check" ? "a URL" : "a file"}`);

    if (command === "compare") {
      for (const badFlag of ["packs", "path", "origin", "sarif-out", "markdown-out"] as const) {
        if (flags[badFlag] !== undefined) throw new AuditInputError(`--${badFlag} is not supported with compare`);
      }
      if (failOn === "blocked") throw new AuditInputError("compare only supports --fail-on gap");
      if (flags.format && flags.format !== "json") throw new AuditInputError("compare only supports --format json");
      let input: unknown;
      try {
        input = JSON.parse(await readInput(operand));
      } catch (err) {
        if (err instanceof AuditInputError) throw err;
        throw new AuditInputError("compare needs a JSON file");
      }
      if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new AuditInputError("compare JSON must be an object with page, schema, and/or feed entries");
      }
      const result = compareOffers(input as Parameters<typeof compareOffers>[0]);
      io.out(JSON.stringify(result, null, 2));
      return failOn === "gap" && [result.price, result.currency, result.stock].some((f) => f.status === "conflict" || f.status === "gap") ? 1 : 0;
    }

    const normPath = (p: string) => (process.platform === "win32" ? resolve(p).toLowerCase() : resolve(p));
    if (flags["sarif-out"] && flags["markdown-out"] && normPath(flags["sarif-out"]) === normPath(flags["markdown-out"])) {
      throw new AuditInputError("--sarif-out and --markdown-out must be different files");
    }
    if (command !== "check") {
      const inResolved = normPath(operand);
      for (const outFlag of ["sarif-out", "markdown-out"] as const) {
        const outPath = flags[outFlag];
        if (outPath && normPath(outPath) === inResolved) {
          throw new AuditInputError(`--${outFlag} must not overwrite the input file`);
        }
      }
    }

    const options: AuditOptions = { packs, path: flags.path, origin: flags.origin };
    let report: AuditReport;
    if (command === "check") {
      if (flags.origin) throw new AuditInputError("--origin is for offline audits; check takes the URL itself");
      report = await auditUrl(operand, { ...io.auditOptions, packs, path: flags.path });
    } else {
      const audit = { html: auditHtml, feed: auditFeed, robots: auditRobots, llms: auditLlmsTxt }[command as "html" | "feed" | "robots" | "llms"];
      report = audit(await readInput(operand), { ...options, target: operand });
    }

    io.out(formatReport(report, format));
    if (flags["sarif-out"]) await Bun.write(flags["sarif-out"], formatReport(report, "sarif"));
    if (flags["markdown-out"]) await Bun.write(flags["markdown-out"], formatReport(report, "markdown"));
    return failOn && failed(report, failOn) ? 1 : 0;
  } catch (err) {
    if (err instanceof AuditInputError) {
      io.err(`error: ${err.message}\nRun "baskon-audit --help" for usage.`);
      return 2;
    }
    if (err instanceof UnsafeUrlError) {
      io.err(`refused: ${err.message}`);
      return 3;
    }
    io.err(`error: ${(err as Error)?.message ?? "unexpected failure"}`);
    return 3;
  }
}

if (import.meta.main) process.exitCode = await runCli(process.argv.slice(2));
