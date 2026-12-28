import MarkdownIt from "markdown-it";
import { escapeHtml, highlightCode } from "./highlight";

export interface TocEntry {
  id: string;
  title: string;
  level: number;
}

export interface RenderedMarkdown {
  html: string;
  toc: TocEntry[];
}

/** GitHub-compatible heading slug, so README `#anchor` links keep working. */
export function slugify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

const EXTERNAL = /^([a-z][a-z0-9+.-]*:|\/\/)/i;

/**
 * Render a library README to HTML.
 * - fenced code uses the same markup as <CodeBlock> (Prism highlighted)
 * - headings get GitHub-style ids and are collected into a table of contents
 * - relative links/images are resolved against the library's GitHub repo
 */
export function renderMarkdown(source: string, repo: string): RenderedMarkdown {
  const md = new MarkdownIt({ html: true, linkify: true, typographer: false });
  const toc: TocEntry[] = [];
  const seen = new Map<string, number>();

  md.renderer.rules.fence = (tokens, idx) => {
    const token = tokens[idx];
    const lang = (token.info || "").trim().split(/\s+/)[0] || "";
    const code = token.content.replace(/\n$/, "");
    const label = lang || "text";
    return (
      `<div class="code-block"><div class="code-header">` +
      `<div class="header-tag"><span class="lang-dot"></span><span>${escapeHtml(label)}</span></div>` +
      `<button type="button" class="copy-btn" data-copy="${escapeHtml(code)}">Copy</button></div>` +
      `<pre class="code-pre" spellcheck="false"><code class="language-${escapeHtml(label)}">${highlightCode(code, lang)}</code></pre></div>`
    );
  };
  md.renderer.rules.code_block = md.renderer.rules.fence;

  const resolve = (url: string, kind: "blob" | "raw"): string => {
    if (url.startsWith("#") || EXTERNAL.test(url)) return url;
    const clean = url.replace(/^\.?\//, "");
    return kind === "raw" ? `${repo}/raw/HEAD/${clean}` : `${repo}/blob/HEAD/${clean}`;
  };

  md.core.ruler.push("collidor_headings_and_links", (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.type === "heading_open") {
        const inline = tokens[i + 1];
        const title = inline.children?.map((c) => c.content).join("") ?? inline.content;
        let id = slugify(title);
        const count = seen.get(id) ?? 0;
        seen.set(id, count + 1);
        if (count > 0) id = `${id}-${count}`;
        token.attrSet("id", id);
        const level = Number(token.tag.slice(1));
        if (level >= 2 && level <= 3) toc.push({ id, title, level });
      }
      if (token.type === "inline" && token.children) {
        for (const child of token.children) {
          if (child.type === "link_open") {
            const href = child.attrGet("href") ?? "";
            const resolved = resolve(href, "blob");
            child.attrSet("href", resolved);
            if (!resolved.startsWith("#")) {
              child.attrSet("target", "_blank");
              child.attrSet("rel", "noopener noreferrer");
            }
          } else if (child.type === "image") {
            child.attrSet("src", resolve(child.attrGet("src") ?? "", "raw"));
            child.attrSet("loading", "lazy");
          }
        }
      }
    }
  });

  return { html: md.render(source), toc };
}
