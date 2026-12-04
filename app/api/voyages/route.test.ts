import { afterEach, describe, expect, it, vi } from "vitest";

const { createVoyage } = vi.hoisted(() => ({ createVoyage: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentEmployee: vi.fn().mockResolvedValue({ id: "employee-1", role: "EMPLOYEE" }) }));
vi.mock("@/lib/transport/service", () => ({
  transportService: { createVoyage },
  TransportError: class TransportError extends Error { code = "MOCK"; status = 409; },
}));

import { GET, POST } from "./route";

describe("voyage API feature gate", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

  it("rejects direct voyage creation while its feature is disabled", async () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURE_SEA_VOYAGES", "true");
    const response = await POST(new Request("http://localhost/api/voyages", { method: "POST", body: "{}" }));
    const listResponse = await GET(new Request("http://localhost/api/voyages"));

    expect(response.status).toBe(404);
    expect(listResponse.status).toBe(404);
    expect(createVoyage).not.toHaveBeenCalled();
  });
});
