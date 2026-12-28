import { copyFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig, type Plugin, lazyPlugins } from "vite-plus";

const root = fileURLToPath(new URL(".", import.meta.url));

/**
 * Public base path. GitHub Pages serves project sites from a sub-path
 * (e.g. `/collidor/`), so CI passes `DOCS_BASE=/collidor/`. Defaults to `/`.
 * Always normalised to start and end with a slash.
 */
function resolveBase(raw: string | undefined): string {
  const value = (raw ?? "").trim();
  if (value === "" || value === "/") return "/";
  return `/${value.replace(/^\/+|\/+$/g, "")}/`;
}

/**
 * GitHub Pages has no SPA fallback, but it serves `404.html` for unknown
 * paths. Emitting a copy of `index.html` makes deep links (e.g. /struct/forms)
 * load the app, and vue-router then resolves the URL on the client.
 */
function spaFallback(): Plugin {
  let outDir = "";
  return {
    name: "collidor-docs:spa-404",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const index = resolve(outDir, "index.html");
      if (existsSync(index)) copyFileSync(index, resolve(outDir, "404.html"));
    },
  };
}

// `@collidor/ui` only exports its tokens; the component stylesheet and the
// themes are consumed straight from its `src/` folder (workspace link).
const uiPackage = resolve(root, "node_modules/@collidor/ui");

export default defineConfig({
  base: resolveBase(process.env.DOCS_BASE),
  resolve: {
    dedupe: ["lit", "lit-html", "@lit/reactive-element"],
    alias: [{ find: /^@collidor\/ui\/src\/(.*)$/, replacement: `${uiPackage}/src/$1` }],
  },
  plugins: lazyPlugins(() => [
    vue({
      template: {
        compilerOptions: {
          isCustomElement: (tag) => tag.startsWith("ui-"),
        },
      },
    }),
    spaFallback(),
  ]),
  server: {
    fs: {
      // README sources live in the sibling library folders.
      allow: [resolve(root, "..")],
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    chunkSizeWarningLimit: 1200,
  },
});
