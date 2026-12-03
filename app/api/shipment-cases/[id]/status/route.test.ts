import { afterEach, describe, expect, it, vi } from "vitest";

const { transition } = vi.hoisted(() => ({ transition: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentEmployee: vi.fn().mockResolvedValue({ id: "employee-1", role: "EMPLOYEE" }) }));
vi.mock("@/lib/transport/service", () => ({
  transportService: { transition },
  TransportError: class TransportError extends Error { code = "MOCK"; status = 409; },
}));

import { POST } from "./route";

describe("manual shipment status API", () => {
  afterEach(() => vi.clearAllMocks());

  it("rejects clearance status changes through the manual transport endpoint", async () => {
    const response = await POST(new Request("http://local", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "IN_CLEARANCE" }) }), { params: Promise.resolve({ id: "case-1" }) });

    expect(response.status).toBe(400);
    expect(transition).not.toHaveBeenCalled();
  });

  it("passes the authenticated employee to the transition service", async () => {
    transition.mockResolvedValue({ id: "history-1" });
    const response = await POST(new Request("http://local", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "AT_SEA" }) }), { params: Promise.resolve({ id: "case-1" }) });

    expect(response.status).toBe(200);
    expect(transition).toHaveBeenCalledWith("case-1", "AT_SEA", "employee-1", undefined);
  });
});
