import { resolve } from "node:path";
import { mergeConfig } from "vite-plus";
import base from "../vite.config.ts";

// Dev server for the e2e harness page. It reuses the library's own vite config (sibling-checkout
// aliases, Lit dedupe, `useDefineForClassFields: false`) and only adds what serving a page needs.
export default mergeConfig(base, {
  root: resolve(__dirname, "harness"),
  // the sibling checkouts live outside this package, so the dev server must be allowed to read them
  server: {
    fs: { allow: [resolve(__dirname, "../.."), resolve(__dirname, "../../..")] },
  },
  // `test` is the vitest section of the base config; irrelevant for serving
  build: { lib: false },
});
