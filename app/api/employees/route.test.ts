import { beforeEach, describe, expect, it, vi } from "vitest";

const { authorizeAdminApi, create, hash } = vi.hoisted(() => ({
  authorizeAdminApi: vi.fn(),
  create: vi.fn(),
  hash: vi.fn(),
}));

vi.mock("argon2", () => ({ default: { hash } }));
vi.mock("@/lib/auth/api", () => ({ authorizeAdminApi }));
vi.mock("@/lib/prisma", () => ({ prisma: { employee: { create } } }));

import { POST } from "./route";

const employeeData = {
  fullName: "Test Employee",
  username: "test.employee",
  role: "EMPLOYEE",
  isActive: true,
};

describe("POST /api/employees password policy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authorizeAdminApi.mockResolvedValue({ employee: { id: "admin" }, response: null });
    hash.mockResolvedValue("argon2-hash");
    create.mockResolvedValue({ id: "employee-1" });
  });

  it.each([3, 13])("returns Persian validation guidance for a %i-character password", async (length) => {
    const response = await POST(new Request("http://local/api/employees", {
      method: "POST",
      body: JSON.stringify({ ...employeeData, password: "a".repeat(length) }),
    }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toMatch(/گذرواژه/);
    expect(create).not.toHaveBeenCalled();
    expect(hash).not.toHaveBeenCalled();
  });

  it("accepts a 4-character password and continues to hash it", async () => {
    const response = await POST(new Request("http://local/api/employees", {
      method: "POST",
      body: JSON.stringify({ ...employeeData, password: "abcd" }),
    }));

    expect(response.status).toBe(201);
    expect(hash).toHaveBeenCalledWith("abcd");
    expect(create).toHaveBeenCalledWith({
      data: { ...employeeData, passwordHash: "argon2-hash" },
      select: expect.any(Object),
    });
  });
});
