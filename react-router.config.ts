import type { Config } from "@react-router/dev/config";

// Every page is built ahead of time into a finished HTML file (no server rendering). The Worker serves the files
// and keeps handling forms, sign-in and data. BUILD_DIR lets parallel local builds write to separate folders.
export default {
  ssr: false,
  buildDirectory: process.env.BUILD_DIR || "build",
  prerender: ["/", "/vendors", "/vendors/sign-in", "/vendors/account", "/vendors/continue", "/visits/confirm", "/owners", "/tenants", "/tenants/invite", "/account/action", "/reference", "/404"],
} satisfies Config;
