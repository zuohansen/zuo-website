// Applies schema.sql to the test database once per test file. Each test then gets its own isolated copy.
import { env } from "cloudflare:test";

const statements = env.TEST_SCHEMA
  .replace(/--[^\n]*/g, "")
  .split(";")
  .map((s) => s.trim())
  .filter(Boolean);
for (const sql of statements) await env.DB.prepare(sql).run();
