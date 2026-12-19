// I. Regression: what works on the live site today keeps working while the tenant portal is built.
import { SELF } from "cloudflare:test";
import { describe, it, expect } from "vitest";

const SITE = "https://prospecthorizon.properties";

describe("I1. Existing pages and APIs", () => {
  it("serves the home page", async () => {
    const res = await SELF.fetch(`${SITE}/`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("<title>Property management with no monthly fee · Prospect Horizon Properties</title>");
    expect(html).toContain("No monthly fee. No markups. We get paid only when we save you money.");
  });

  it("serves the vendor pages", async () => {
    for (const path of ["/vendors", "/vendors/sign-in", "/vendors/account"]) {
      const res = await SELF.fetch(`${SITE}${path}`);
      expect(res.status, path).toBe(200);
    }
  });

  it("lists open jobs as JSON", async () => {
    const res = await SELF.fetch(`${SITE}/api/jobs`);
    expect(res.status).toBe(200);
    expect(await res.json()).toHaveProperty("jobs");
  });

  it("refuses a vendor answer from another origin", async () => {
    const res = await SELF.fetch(`${SITE}/api/vendors`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
      body: "{}",
    });
    expect(res.status).toBe(403);
  });

  it("answers 404 for a confirm link that doesn't exist", async () => {
    const res = await SELF.fetch(`${SITE}/visits/confirm?t=${"A".repeat(43)}`);
    expect(res.status).toBe(404);
  });

  it("does not serve the code or test files", async () => {
    for (const path of ["/worker/index.js", "/schema.sql", "/package.json", "/vitest.config.js", "/test/setup.js"]) {
      const res = await SELF.fetch(`${SITE}${path}`);
      expect(res.status, path).toBe(404);
    }
  });
});

describe("I2. Old-domain redirects", () => {
  it("sends zuopropertymanagement.com to the same path on the new domain", async () => {
    const res = await SELF.fetch("https://zuopropertymanagement.com/vendors?x=1", { redirect: "manual" });
    expect(res.status).toBe(301);
    expect(res.headers.get("Location")).toBe("https://prospecthorizon.properties/vendors?x=1");
  });
});
