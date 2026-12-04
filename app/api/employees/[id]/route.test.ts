import { beforeEach, describe, expect, it, vi } from "vitest";

const { authorizeAdminApi, hash, query, withTransaction } = vi.hoisted(() => ({ authorizeAdminApi: vi.fn(), hash: vi.fn(), query: vi.fn(), withTransaction: vi.fn() }));
vi.mock("argon2", () => ({ default: { hash } }));
vi.mock("@/lib/auth/api", () => ({ authorizeAdminApi }));
vi.mock("@/lib/db", () => ({ query, withTransaction }));
import { POST } from "./route";

const context = { params: Promise.resolve({ id: "employee-1" }) };
const client = { query: vi.fn() };

describe("POST /api/employees/[id] password reset policy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authorizeAdminApi.mockResolvedValue({ employee: { id: "admin" }, response: null });
    hash.mockResolvedValue("argon2-hash");
    client.query.mockReset().mockResolvedValueOnce({ rowCount: 1, rows: [{ id: "employee-1" }] }).mockResolvedValueOnce({ rowCount: 1, rows: [] });
    withTransaction.mockImplementation((work: (client: typeof client) => Promise<unknown>) => work(client));
  });
  it.each([3, 13])("rejects a %i-character reset password with Persian guidance", async length => {
    const response = await POST(new Request("http://local/api/employees/employee-1", { method: "POST", body: JSON.stringify({ password: "a".repeat(length) }) }), context);
    expect(response.status).toBe(400);
    expect(hash).not.toHaveBeenCalled();
    expect(withTransaction).not.toHaveBeenCalled();
  });
  it("hashes a valid password and revokes active sessions transactionally", async () => {
    const response = await POST(new Request("http://local/api/employees/employee-1", { method: "POST", body: JSON.stringify({ password: "a".repeat(12) }) }), context);
    expect(response.status).toBe(200);
    expect(hash).toHaveBeenCalledWith("a".repeat(12));
    expect(withTransaction).toHaveBeenCalledOnce();
    expect(client.query).toHaveBeenCalledTimes(2);
    expect(client.query.mock.calls[0][0]).toContain("UPDATE employees SET password_hash");
    expect(client.query.mock.calls[1][0]).toContain("UPDATE employee_sessions SET revoked_at");
  });
});
