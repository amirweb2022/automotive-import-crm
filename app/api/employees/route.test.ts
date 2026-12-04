import { beforeEach, describe, expect, it, vi } from "vitest";
const { authorizeAdminApi, hash, query } = vi.hoisted(() => ({ authorizeAdminApi: vi.fn(), hash: vi.fn(), query: vi.fn() }));
vi.mock("argon2", () => ({ default: { hash } }));
vi.mock("@/lib/auth/api", () => ({ authorizeAdminApi }));
vi.mock("@/lib/db", () => ({ query }));
import { POST } from "./route";
const employeeData = { fullName: "Test Employee", username: "test.employee", role: "EMPLOYEE", isActive: true };
describe("POST /api/employees password policy", () => {
  beforeEach(() => { vi.clearAllMocks(); authorizeAdminApi.mockResolvedValue({ employee: { id: "admin" }, response: null }); hash.mockResolvedValue("argon2-hash"); query.mockResolvedValue({ rows: [{ id: "employee-1" }], rowCount: 1 }); });
  it.each([3, 13])("returns validation guidance for a %i-character password", async length => {
    const response = await POST(new Request("http://local/api/employees", { method: "POST", body: JSON.stringify({ ...employeeData, password: "a".repeat(length) }) }));
    expect(response.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
    expect(hash).not.toHaveBeenCalled();
  });
  it("accepts a 4-character password and stores only its hash", async () => {
    const response = await POST(new Request("http://local/api/employees", { method: "POST", body: JSON.stringify({ ...employeeData, password: "abcd" }) }));
    expect(response.status).toBe(201);
    expect(hash).toHaveBeenCalledWith("abcd");
    expect(query).toHaveBeenCalledOnce();
    expect(query.mock.calls[0][0]).toContain("INSERT INTO employees");
    expect(query.mock.calls[0][1]).toEqual([expect.any(String), employeeData.fullName, employeeData.username, "argon2-hash", "EMPLOYEE", true]);
  });
});
