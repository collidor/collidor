import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    entry: {
      index: "./src/index.ts",
      "bridges/axon": "./src/bridges/axon.ts",
      "bridges/zod": "./src/bridges/zod.ts",
      "bridges/jsonSchema": "./src/bridges/jsonSchema.ts",
      "form/index": "./src/form/index.ts",
    },
    format: ["esm", "cjs"],
    // keep the existing file names: index.js / index.cjs / index.d.ts / index.d.cts
    fixedExtension: false,
    dts: true,
    tsconfig: "tsconfig.build.json",
    sourcemap: true,
    clean: true,
    deps: { neverBundle: ["zod", "vee-validate"] },
  },
  test: {
    environment: "node",
  },
});
