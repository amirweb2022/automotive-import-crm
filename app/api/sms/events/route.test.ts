import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/auth", () => ({ getCurrentEmployee: vi.fn() }));
import { getCurrentEmployee } from "@/lib/auth";
import { GET } from "./route";

describe("disabled SMS event API", () => {
  beforeEach(() => vi.resetAllMocks());

  it("requires authentication", async () => {
    vi.mocked(getCurrentEmployee).mockResolvedValue(null as never);
    expect((await GET()).status).toBe(401);
  });

  it("returns gone for authenticated staff", async () => {
    vi.mocked(getCurrentEmployee).mockResolvedValue({ id: "employee-1" } as never);
    expect((await GET()).status).toBe(410);
  });
});
