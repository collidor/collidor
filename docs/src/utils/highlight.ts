import "./prism-manual";
import Prism from "prismjs";
import "prismjs/components/prism-markup";
import "prismjs/components/prism-css";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-bash";
import "prismjs/components/prism-json";
import "prismjs/components/prism-sql";
import "prismjs/components/prism-yaml";

// Configure Vue SFC grammar with TypeScript script block support
if (Prism.languages.markup && Prism.languages.typescript) {
  Prism.languages.vue = Prism.languages.extend("markup", {});
  Prism.languages.insertBefore("vue", "tag", {
    script: {
      pattern: /(<script[\s\S]*?>)[\s\S]*?(?=<\/script>)/i,
      lookbehind: true,
      inside: Prism.languages.typescript,
      alias: "language-typescript",
    },
  });
}

const ALIASES: Record<string, string> = {
  ts: "typescript",
  tsx: "typescript",
  mts: "typescript",
  js: "javascript",
  jsx: "javascript",
  mjs: "javascript",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  console: "bash",
  html: "markup",
  xml: "markup",
  svg: "markup",
  yml: "yaml",
  jsonc: "json",
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Highlight `code` with Prism. Unknown or empty languages are returned as
 * escaped plain text (never throws).
 */
export function highlightCode(code: string, lang = "typescript"): string {
  if (!code) return "";
  const requested = lang.toLowerCase();
  const normalized = ALIASES[requested] ?? requested;
  const grammar = Prism.languages[normalized];
  if (!grammar) return escapeHtml(code);
  return Prism.highlight(code, grammar, normalized);
}
