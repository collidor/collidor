import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    entry: [
      "./src/command.ts",
      "./src/event.ts",
      "./src/injector.ts",
      "./src/observable-command.ts",
      "./src/observable-event.ts",
      "./src/result.ts",
      "./src/schema-command.ts",
      "./src/struct.ts",
    ],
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
