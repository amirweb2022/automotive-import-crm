import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ getCurrentEmployee: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: vi.fn(), smsTemplate: { findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), aggregate: vi.fn() } } }));
import { getCurrentEmployee } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { POST } from "./route";
import { PATCH } from "./[id]/route";

describe("SMS template authorization and activation defaults", () => {
  beforeEach(() => vi.resetAllMocks());
  it("rejects employee template writes", async () => {
    vi.mocked(getCurrentEmployee).mockResolvedValue({ role: "EMPLOYEE" } as never);
    const response = await POST(new Request("http://local/api/sms/templates", { method: "POST", body: JSON.stringify({ eventType: "AT_SEA", name: "test", body: "Test" }) }));
    expect(response.status).toBe(403);
    expect(prisma.smsTemplate.create).not.toHaveBeenCalled();
  });
  it("rejects employee activation attempts before reading template data", async () => {
    vi.mocked(getCurrentEmployee).mockResolvedValue({ role: "EMPLOYEE" } as never);
    const response = await PATCH(new Request("http://local/api/sms/templates/template-1", { method: "PATCH", body: JSON.stringify({ action: "activate" }) }), { params: Promise.resolve({ id: "template-1" }) });
    expect(response.status).toBe(403);
    expect(prisma.smsTemplate.findUnique).not.toHaveBeenCalled();
  });
  it("creates ADMIN templates inactive even if the request asks to activate", async () => {
    vi.mocked(getCurrentEmployee).mockResolvedValue({ role: "ADMIN" } as never);
    vi.mocked(prisma.smsTemplate.findFirst).mockResolvedValue(null as never);
    vi.mocked(prisma.smsTemplate.create).mockResolvedValue({ isActive: false } as never);
    const response = await POST(new Request("http://local/api/sms/templates", { method: "POST", body: JSON.stringify({ eventType: "AT_SEA", name: "test", body: "Test", isActive: true }) }));
    expect(response.status).toBe(201);
    expect(prisma.smsTemplate.create).toHaveBeenCalledWith({ data: expect.objectContaining({ isActive: false, version: 1 }) });
  });
});
