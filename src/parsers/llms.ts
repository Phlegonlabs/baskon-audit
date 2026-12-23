// llms.txt structure parser (https://llmstxt.org layout): H1 title, "> " summary,
// H2 sections of Markdown links. Line scanning only, so hostile input stays linear.

export const MAX_LLMS_CHARS = 1_000_000;
const MAX_LINKS = 2000;

export interface LlmsLink {
  text: string;
  url: string;
  section: string | null;
  line: number;
}

export interface ParsedLlms {
  title: string | null;
  summary: string | null;
  sections: string[];
  links: LlmsLink[];
  /** Links that are not absolute https:// URLs. */
  insecureLinks: LlmsLink[];
  duplicateUrls: string[];
  coversSitemap: boolean;
  coversShipping: boolean;
  coversReturns: boolean;
  coversPrivacy: boolean;
}

/** [text](url) pairs on one line, found in a single left-to-right pass. */
function scanLinks(line: string): Array<{ text: string; url: string }> {
  const out: Array<{ text: string; url: string }> = [];
  let open = -1;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === "[") open = i;
    else if (c === "]" && open !== -1 && line[i + 1] === "(") {
      const close = line.indexOf(")", i + 2);
      if (close === -1) break;
      const url = line.slice(i + 2, close).trim().split(/\s/)[0] ?? "";
      out.push({ text: line.slice(open + 1, i).trim(), url });
      open = -1;
      i = close;
    }
  }
  return out;
}

export function parseLlmsTxt(markdown: string): ParsedLlms {
  const lines = (markdown ?? "").slice(0, MAX_LLMS_CHARS).replace(/^\ufeff/, "").split(/\r\n|\r|\n/);
  let title: string | null = null;
  let summary: string | null = null;
  let section: string | null = null;
  let fenced = false;
  const sections: string[] = [];
  const links: LlmsLink[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trim();
    if (line.startsWith("```") || line.startsWith("~~~")) {
      fenced = !fenced;
      continue;
    }
    if (fenced || !line) continue;
    if (line.startsWith("# ")) title ??= line.slice(2).trim() || null;
    else if (line.startsWith("## ")) {
      section = line.slice(3).trim();
      if (sections.length < 200) sections.push(section);
    } else if (line.startsWith(">") && section === null) summary ??= line.slice(1).trim() || null;
    for (const link of scanLinks(line)) {
      if (links.length < MAX_LINKS) links.push({ ...link, section, line: i + 1 });
    }
  }

  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const { url } of links) {
    if (seen.has(url)) duplicates.add(url);
    seen.add(url);
  }

  const all = lines.join("\n").toLowerCase();
  const mentions = (words: string[]) => words.some((w) => all.includes(w));

  return {
    title,
    summary,
    sections,
    links,
    insecureLinks: links.filter((l) => !/^https:\/\/[^/\s]/i.test(l.url)),
    duplicateUrls: [...duplicates],
    coversSitemap: mentions(["sitemap", "網站地圖", "网站地图"]),
    coversShipping: mentions(["shipping", "delivery", "運費", "運送", "配送", "运费"]),
    coversReturns: mentions(["return", "refund", "退貨", "退款", "退换", "退貨"]),
    coversPrivacy: mentions(["privacy", "隱私", "隐私"]),
  };
}

/** Structural problems that make the file hard to use. Empty means well formed. A summary is only recommended: llmstxt.org requires the title. */
export function llmsProblems(p: ParsedLlms): string[] {
  const out: string[] = [];
  if (!p.title) out.push("missing H1 title");
  if (!p.sections.length) out.push("no H2 sections");
  if (!p.links.length) out.push("no Markdown links");
  if (p.insecureLinks.length) out.push(`${p.insecureLinks.length} link(s) are not absolute https:// URLs`);
  if (p.duplicateUrls.length) out.push(`${p.duplicateUrls.length} duplicated link URL(s)`);
  return out;
}
