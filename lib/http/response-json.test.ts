import { describe, expect, it } from "vitest";
import { readJsonResponse } from "./response-json";

describe("readJsonResponse", () => {
  it("returns null for an empty successful response", async () => {
    await expect(readJsonResponse(new Response(null, { status: 204 }))).resolves.toBeNull();
  });

  it("returns null for malformed or incomplete JSON", async () => {
    await expect(readJsonResponse(new Response("{"))).resolves.toBeNull();
  });

  it("reads a JSON body", async () => {
    await expect(readJsonResponse(new Response('{"data":{"loadedCount":2}}'))).resolves.toEqual({ data: { loadedCount: 2 } });
  });
});
