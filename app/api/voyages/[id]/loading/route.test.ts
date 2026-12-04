import { beforeEach, describe, expect, it, vi } from "vitest";

const { authorizedForFeature, transportErrorResponse, recordVoyageLoading } = vi.hoisted(() => ({
  authorizedForFeature: vi.fn(),
  transportErrorResponse: vi.fn(),
  recordVoyageLoading: vi.fn(),
}));
vi.mock("@/lib/transport/http", () => ({ authorizedForFeature, transportErrorResponse }));
vi.mock("@/lib/transport/service", () => ({ transportService: { recordVoyageLoading } }));

import { POST } from "./route";

describe("POST voyage loading response contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authorizedForFeature.mockResolvedValue({ employee: { id: "employee-1" }, response: null });
  });

  it("returns a JSON data envelope after the transactional loading operation", async () => {
    recordVoyageLoading.mockResolvedValue({ loadedCount: 2 });
    const response = await POST(new Request("http://local/api/voyages/v1/loading", { method: "POST" }), { params: Promise.resolve({ id: "v1" }) });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ data: { loadedCount: 2 } });
    expect(recordVoyageLoading).toHaveBeenCalledWith("v1", "employee-1");
  });

  it("returns a JSON error envelope for a failed operation", async () => {
    const failure = new Error("invalid manifest");
    recordVoyageLoading.mockRejectedValue(failure);
    const errorResponse = Response.json({ error: { code: "EMPTY_MANIFEST", message: "فهرست خالی است" } }, { status: 409 });
    transportErrorResponse.mockReturnValue(errorResponse);
    const response = await POST(new Request("http://local/api/voyages/v1/loading", { method: "POST" }), { params: Promise.resolve({ id: "v1" }) });
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({ error: { code: "EMPTY_MANIFEST", message: "فهرست خالی است" } });
    expect(transportErrorResponse).toHaveBeenCalledWith(failure);
  });
});
