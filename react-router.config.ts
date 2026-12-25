import type { Config } from "@react-router/dev/config";
import { prerenderPaths } from "./app/i18n/pages";

// Every page is built ahead of time into a finished HTML file (no server rendering). The Worker serves the files
// and keeps handling forms, sign-in and data. BUILD_DIR lets parallel local builds write to separate folders.
// The list of pages is app/i18n/pages.ts: the English pages, /reference, /404, and the same pages under /zh and /es.
export default {
  ssr: false,
  buildDirectory: process.env.BUILD_DIR || "build",
  prerender: prerenderPaths(),
} satisfies Config;
