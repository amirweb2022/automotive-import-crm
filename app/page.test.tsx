import { describe, expect, it, vi } from "vitest";

const { requireAuth, getOverview } = vi.hoisted(() => ({ requireAuth: vi.fn(), getOverview: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAuth }));
vi.mock("@/lib/reports/service", () => ({ reportsService: { getOverview } }));
vi.mock("@/lib/reports/validation", () => ({ reportQuerySchema: { parse: () => ({}) } }));
vi.mock("@/components/reports/report-browser", () => ({ ReportBrowser: () => null }));
import DashboardPage from "./page";

describe("dashboard server access control", () => {
  it("does not load dashboard data when server authentication redirects an unauthenticated visitor", async () => {
    requireAuth.mockRejectedValueOnce(new Error("REDIRECT:/login"));
    await expect(DashboardPage()).rejects.toThrow("REDIRECT:/login");
    expect(getOverview).not.toHaveBeenCalled();
  });
});
