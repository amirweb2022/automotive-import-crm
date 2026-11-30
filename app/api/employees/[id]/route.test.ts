import { beforeEach, describe, expect, it, vi } from "vitest";

const { authorizeAdminApi, findUnique, hash, transaction, update, updateMany } = vi.hoisted(() => ({
  authorizeAdminApi: vi.fn(),
  findUnique: vi.fn(),
  hash: vi.fn(),
  transaction: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
}));

vi.mock("argon2", () => ({ default: { hash } }));
vi.mock("@/lib/auth/api", () => ({ authorizeAdminApi }));
vi.mock("@/lib/prisma", () => ({ prisma: {
  employee: { findUnique, update },
  employeeSession: { updateMany },
  $transaction: transaction,
} }));

import { POST } from "./route";

const context = { params: Promise.resolve({ id: "employee-1" }) };

describe("POST /api/employees/[id] password reset policy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authorizeAdminApi.mockResolvedValue({ employee: { id: "admin" }, response: null });
    hash.mockResolvedValue("argon2-hash");
    findUnique.mockResolvedValue({ id: "employee-1" });
    update.mockResolvedValue({});
    updateMany.mockResolvedValue({ count: 1 });
    transaction.mockResolvedValue([]);
  });

  it.each([3, 13])("rejects a %i-character reset password with Persian guidance", async (length) => {
    const response = await POST(new Request("http://local/api/employees/employee-1", {
      method: "POST",
      body: JSON.stringify({ password: "a".repeat(length) }),
    }), context);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toMatch(/گذرواژه/);
    expect(hash).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });

  it("accepts a 12-character reset password and revokes active sessions", async () => {
    const response = await POST(new Request("http://local/api/employees/employee-1", {
      method: "POST",
      body: JSON.stringify({ password: "a".repeat(12) }),
    }), context);

    expect(response.status).toBe(200);
    expect(hash).toHaveBeenCalledWith("a".repeat(12));
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { employeeId: "employee-1", revokedAt: null } }));
  });
});
