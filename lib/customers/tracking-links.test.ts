import { beforeEach, describe, expect, it, vi } from "vitest";
const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/lib/db", () => ({ query }));
import { trackingLinksService } from "./tracking-links";

describe("tracking links customer search", () => {
  beforeEach(() => vi.clearAllMocks());
  it("filters to current assignments with an open case using parameterized SQL", async () => {
    query.mockResolvedValueOnce({ rows: [], rowCount: 0 }).mockResolvedValueOnce({ rows: [{ total: "0" }] });
    await trackingLinksService.search("", 1, 10);
    expect(query.mock.calls[0][0]).toContain("r.ended_at IS NULL");
    expect(query.mock.calls[0][0]).toContain("s.lifecycle = 'OPEN'");
    expect(query.mock.calls[0][0]).toContain("ORDER BY c.created_at DESC, c.id ASC LIMIT $1 OFFSET $2");
    expect(query.mock.calls[0][1]).toEqual([10, 0]);
  });
  it("normalizes phone digits and binds name and phone patterns", async () => {
    query.mockResolvedValueOnce({ rows: [{ id: "c1", displayName: "Customer", trackingToken: "stable", total: "2" }] });
    const result = await trackingLinksService.search("۰۹۱۲-۳۴۵", 1, 10);
    expect(query.mock.calls[0][0]).toContain("c.display_name ILIKE $1");
    expect(query.mock.calls[0][1]).toEqual(["%۰۹۱۲-۳۴۵%", "%0912345%", "%+98912345%", 10, 0]);
    expect(result.total).toBe(2);
  });
  it("uses stable server-side pagination and matching totals", async () => {
    query.mockResolvedValueOnce({ rows: [{ id: "c1", displayName: "Customer", trackingToken: "t", total: "23" }] });
    const result = await trackingLinksService.search("مریم", 3, 10);
    expect(query.mock.calls[0][1].slice(-2)).toEqual([10, 20]);
    expect(result).toMatchObject({ total: 23, page: 3, pageSize: 10, totalPages: 3 });
  });
  it("returns a stable read-only permanent token", async () => {
    query.mockResolvedValueOnce({ rows: [{ id: "customer-1", displayName: "Customer", trackingToken: "permanent-token", total: "1" }] });
    const result = await trackingLinksService.search("", 1, 10);
    expect(result.items).toEqual([{ id: "customer-1", displayName: "Customer", trackingToken: "permanent-token" }]);
    expect(query.mock.calls[0][0]).not.toMatch(/UPDATE|INSERT|DELETE/i);
  });
  it("reflects eligibility changes while keeping the customer token unchanged", async () => {
    const customer = { id: "customer-1", displayName: "Customer", trackingToken: "permanent-token", total: "1" };
    query.mockResolvedValueOnce({ rows: [customer] }).mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ total: "0" }] }).mockResolvedValueOnce({ rows: [customer] });
    const first = await trackingLinksService.search("", 1, 10);
    const closed = await trackingLinksService.search("", 1, 10);
    const reopened = await trackingLinksService.search("", 1, 10);
    expect(first.items).toHaveLength(1);
    expect(closed.items).toHaveLength(0);
    expect(reopened.items[0].trackingToken).toBe(first.items[0].trackingToken);
  });
});
