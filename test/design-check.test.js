// The design check as a test: a page file that types a size or colour by hand (p-[13px], bg-[#123456]) fails the
// whole test run. The same rules run from the command line with `npm run check:design`.
import { describe, expect, it } from "vitest";
import { checkSources, format, tokenProblems } from "../scripts/design-core.mjs";
import allowlist from "../scripts/design-allowlist.json";

// Every page file's text, read when the test is built (the test itself runs inside the Workers runtime, which has no
// file access).
const files = import.meta.glob("../app/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });
const sources = Object.fromEntries(
  Object.entries(files)
    .filter(([path]) => !path.endsWith(".d.ts"))
    .map(([path, text]) => [path.replace("../", ""), text])
);

describe("design check", () => {
  it("finds no hand-typed sizes or colours outside the allowlist", () => {
    const result = checkSources(sources, allowlist.allow);
    expect(Object.keys(sources).length).toBeGreaterThan(50);
    expect(format(result)).toBe("");
  });

  it("flags hand-typed sizes and colours", () => {
    for (const bad of ["p-[13px]", "text-[17px]", "w-[350px]", "gap-[1.1rem]", "rounded-[10px]", "bg-[#123456]", "text-[rgb(10,20,30)]", "md:min-[800px]:p-4"]) {
      expect(tokenProblems(bad), bad).not.toEqual([]);
    }
  });

  it("lets the documented forms through", () => {
    for (const ok of ["grid-cols-[1fr_2fr]", "grid-rows-[auto_1fr]", "@min-[34rem]:whitespace-nowrap", "content-['x']", "min-h-[calc(100svh_-_var(--header-h))]", "p-4", "text-lamp", "bg-[var(--night)]"]) {
      expect(tokenProblems(ok), ok).toEqual([]);
    }
  });

  it("flags a hex colour in an inline style", () => {
    const result = checkSources({ "app/x.tsx": 'export const A = () => <p style={{ color: "#ff0000" }}>x</p>;' }, []);
    expect(result.violations).toHaveLength(1);
  });
});
