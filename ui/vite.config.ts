import { resolve } from "node:path";
import { defineConfig } from "vite-plus";

export default defineConfig(({ mode }) => {
  const isBundle = mode === "bundle";

  return {
    test: {
      environment: "jsdom",
    },
    build: {
      outDir: "dist",
      emptyOutDir: false,
      lib: {
        entry: resolve(__dirname, "src/index.ts"),
        name: "CollidorUI",
        fileName: (format) => (isBundle ? "bundle.js" : `index.${format === "es" ? "js" : "cjs"}`),
        formats: isBundle ? ["es"] : ["es", "cjs"],
      },
      rollupOptions: {
        external: isBundle ? [] : [/^lit(\/|$)/, /^lit-html(\/|$)/, /^@lit\//],
      },
    },
  };
});
