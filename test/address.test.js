// Address suggestions for the contact form (worker/address.js). Google's Places API is faked here; made-up addresses.
import { describe, it, expect, afterEach, vi } from "vitest";
import { SITE, call } from "./helpers.js";
import { formFields } from "../worker/address.js";

const SESSION = "sessionsessionsession1234";
let sent;
function fakePlaces({ status = 200 } = {}) {
  sent = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    sent.push({ url, headers: new Headers(init.headers), body: init.body ? JSON.parse(init.body) : null });
    if (status !== 200) return new Response("{}", { status });
    if (url.endsWith("/places:autocomplete")) {
      return Response.json({
        suggestions: Array.from({ length: 7 }, (_, i) => ({
          placePrediction: {
            placeId: `place_${i}_abcdefghij`,
            text: { text: `${i} Test Street, Atlanta, GA, USA` },
            structuredFormat: { mainText: { text: `${i} Test Street` }, secondaryText: { text: "Atlanta, GA, USA" } },
          },
        })),
      });
    }
    if (url.includes("/places/place_1_abcdefghij")) {
      return Response.json({
        addressComponents: [
          { longText: "1", shortText: "1", types: ["street_number"] },
          { longText: "Test Street", shortText: "Test St", types: ["route"] },
          { longText: "Atlanta", shortText: "Atlanta", types: ["locality", "political"] },
          { longText: "Georgia", shortText: "GA", types: ["administrative_area_level_1", "political"] },
          { longText: "30303", shortText: "30303", types: ["postal_code"] },
          { longText: "United States", shortText: "US", types: ["country", "political"] },
        ],
      });
    }
    throw new Error(`The test didn't expect a request to ${url}`);
  });
}
afterEach(() => vi.restoreAllMocks());

const ask = (path, body, opts = {}) => call(path, { method: "POST", origin: SITE, body, ...opts });

describe("Address suggestions", () => {
  it("asks Google for U.S. and Canadian addresses with the server's key, and gives back at most 5", async () => {
    fakePlaces();
    const res = await ask("/api/address/suggest", { q: "1 Test St", session: SESSION });
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.suggestions).toHaveLength(5);
    expect(data.suggestions[1]).toEqual({ id: "place_1_abcdefghij", main: "1 Test Street", secondary: "Atlanta, GA, USA" });
    expect(sent[0].url).toBe("https://places.googleapis.com/v1/places:autocomplete");
    expect(sent[0].headers.get("X-Goog-Api-Key")).toBe("places_test_not_a_real_key");
    expect(sent[0].body).toMatchObject({ input: "1 Test St", sessionToken: SESSION, includedRegionCodes: ["us", "ca"] });
    expect(JSON.stringify(data)).not.toContain("places_test");
  });

  it("fills the form's fields from the picked address", async () => {
    fakePlaces();
    const data = await (await ask("/api/address/details", { id: "place_1_abcdefghij", session: SESSION })).json();
    expect(data.address).toEqual({ street: "1 Test Street", city: "Atlanta", state: "GA", zip: "30303", country: "US" });
    expect(sent[0].headers.get("X-Goog-FieldMask")).toBe("addressComponents");
    expect(sent[0].url).toContain(`sessionToken=${SESSION}`);
  });

  it("reads Canadian addresses and places with no city part", () => {
    expect(formFields([
      { longText: "1", types: ["street_number"] }, { longText: "Sample Avenue", types: ["route"] },
      { longText: "Toronto", types: ["locality"] }, { shortText: "ON", types: ["administrative_area_level_1"] },
      { longText: "M5V 2T6", types: ["postal_code"] }, { shortText: "CA", types: ["country"] },
    ])).toEqual({ street: "1 Sample Avenue", city: "Toronto", state: "ON", zip: "M5V 2T6", country: "CA" });
    expect(formFields([{ longText: "Sampletown", types: ["postal_town"] }]).city).toBe("Sampletown");
    expect(formFields(undefined)).toEqual({ street: "", city: "", state: "", zip: "", country: "" });
  });

  it("only answers this site's own pages, by POST", async () => {
    fakePlaces();
    expect((await call("/api/address/suggest", { method: "POST", body: { q: "1 Test St", session: SESSION } })).status).toBe(403);
    expect((await ask("/api/address/suggest", { q: "1 Test St", session: SESSION }, { origin: "https://evil.example" })).status).toBe(403);
    expect((await call("/api/address/suggest")).status).toBe(405);
    expect(sent).toHaveLength(0);
  });

  it("refuses short text, a bad session code or a bad place ID, without asking Google", async () => {
    fakePlaces();
    expect((await ask("/api/address/suggest", { q: "ab", session: SESSION })).status).toBe(400);
    expect((await ask("/api/address/suggest", { q: "1 Test St", session: "short" })).status).toBe(400);
    expect((await ask("/api/address/details", { id: "../../x", session: SESSION })).status).toBe(400);
    expect(sent).toHaveLength(0);
  });

  it("without the key answers 503, and when Google fails answers 502, logging only the status", async () => {
    fakePlaces();
    expect((await ask("/api/address/suggest", { q: "1 Test St", session: SESSION }, { envOverride: { GOOGLE_PLACES_KEY: "" } })).status).toBe(503);
    vi.restoreAllMocks();
    fakePlaces({ status: 500 });
    const lines = [];
    vi.spyOn(console, "error").mockImplementation((...a) => lines.push(a.join(" ")));
    expect((await ask("/api/address/suggest", { q: "1 Test St", session: SESSION })).status).toBe(502);
    expect(lines.join("\n")).not.toContain("Test St");
  });
});
