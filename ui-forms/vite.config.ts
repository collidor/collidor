import { resolve } from "node:path";
import { defineConfig } from "vite-plus";

export default defineConfig({
  resolve: {
    // one copy of Lit, whichever package imports it
    dedupe: ["lit", "lit-html", "@lit/reactive-element"],
  },
  test: {
    environment: "jsdom",
    // e2e/ holds Playwright specs, run by `pnpm e2e`
    include: ["src/**/*.spec.ts"],
  },
  build: {
    outDir: "dist",
    emptyOutDir: false,
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "CollidorUIForms",
      fileName: (format) => `index.${format === "es" ? "js" : "cjs"}`,
      formats: ["es", "cjs"],
    },
    rollupOptions: {
      external: [/^lit(\/|$)/, /^lit-html(\/|$)/, /^@lit\//, /^@collidor\//],
    },
  },
});
