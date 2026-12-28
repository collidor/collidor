import { defineConfig } from "vite-plus";

// Workspace-wide settings for `vp check` / `vp lint` / `vp fmt` (Oxlint + Oxfmt).
// Package folders keep their own vite.config.ts for build (`pack`, `build`) and `test` only.
const ignorePatterns = [
  "**/dist/**",
  "**/coverage/**",
  "**/node_modules/**",
  "**/.turbo/**",
  "**/CHANGELOG.md",
  "**/playwright-report/**",
  "**/test-results/**",
  // standalone apps with their own lockfiles, not part of the workspace
  "toolkit/demo/**",
  "**/examples/**",
  "ui/docs/**",
];

export default defineConfig({
  fmt: {
    ignorePatterns,
    overrides: [
      {
        // Lit components keep their `html\`...\`` templates exactly as written: the formatter
        // reflows text inside block elements, which changes `textContent` (and so test output).
        files: ["ui/**/*.ts", "ui-forms/**/*.ts"],
        options: { embeddedLanguageFormatting: "off" },
      },
    ],
  },
  lint: {
    ignorePatterns,
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
    overrides: [
      {
        // Lit binds `this` to the host for `@event=${this.method}` listeners.
        files: ["ui/**", "ui-forms/**"],
        rules: { "typescript/unbound-method": "off" },
      },
      {
        // Form/schema values are `unknown` and are coerced to text on purpose.
        files: ["ui/**", "ui-forms/**", "struct/**"],
        rules: { "typescript/no-base-to-string": "off" },
      },
      {
        // Tests sort plain strings (paths); the default code-unit order is what they assert.
        files: ["struct/__tests__/**", "struct/src/**/__tests__/**"],
        rules: { "typescript/require-array-sort-compare": "off" },
      },
      {
        // `<\/script>` is needed inside JS strings that hold HTML.
        files: ["docs/**"],
        rules: { "no-useless-escape": "off" },
      },
    ],
  },
});
