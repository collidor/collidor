import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    entry: ["./src/main.ts"],
    sourcemap: true,
    minify: true,
    clean: true,
    fixedExtension: false,
    dts: true,
    format: ["cjs", "esm"],
    target: false,
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
