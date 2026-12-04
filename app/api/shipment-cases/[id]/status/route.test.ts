import { afterEach, describe, expect, it, vi } from "vitest";

const { setStatus, getCurrentEmployee } = vi.hoisted(() => ({ setStatus: vi.fn(), getCurrentEmployee: vi.fn().mockResolvedValue({ id: "employee-1", role: "EMPLOYEE" }) }));
vi.mock("@/lib/auth", () => ({ getCurrentEmployee }));
vi.mock("@/lib/transport/service", () => ({
  transportService: { setStatus },
  TransportError: class TransportError extends Error { code = "MOCK"; status = 409; },
}));

import { POST } from "./route";

describe("manual shipment status API", () => {
  afterEach(() => vi.clearAllMocks());

  it("accepts clearance statuses for guarded service validation", async () => {
    const response = await POST(new Request("http://local", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "IN_CLEARANCE" }) }), { params: Promise.resolve({ id: "case-1" }) });

    expect(response.status).toBe(200);
    expect(setStatus).toHaveBeenCalledWith("case-1", "IN_CLEARANCE", "employee-1", undefined);
  });

  it("passes the authenticated employee to the transition service", async () => {
    setStatus.mockResolvedValue({ id: "history-1" });
    const response = await POST(new Request("http://local", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "AT_SEA" }) }), { params: Promise.resolve({ id: "case-1" }) });

    expect(response.status).toBe(200);
    expect(setStatus).toHaveBeenCalledWith("case-1", "AT_SEA", "employee-1", undefined);
  });

  it("rejects an unauthenticated employee before calling the service", async () => {
    getCurrentEmployee.mockResolvedValueOnce(null);
    const response = await POST(new Request("http://local", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "AT_SEA" }) }), { params: Promise.resolve({ id: "case-1" }) });
    expect(response.status).toBe(401);
    expect(setStatus).not.toHaveBeenCalled();
  });
});
