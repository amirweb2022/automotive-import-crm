import { describe, expect, it, vi } from "vitest";
import { nextTransportIdentifier } from "./identifiers";

describe("generated transport identifiers", () => {
  it("uses a Gregorian year and a padded voyage counter", async () => {
    const query = vi.fn().mockResolvedValue([{ value: 42n }]);
    const tx = { $queryRaw: query } as never;
    await expect(nextTransportIdentifier(tx, "voyage", new Date("2026-01-02T00:00:00Z"))).resolves.toBe("VOY-2026-000042");
    expect(query.mock.calls[0][1]).toBe("voyage-2026");
  });
  it("uses a global padded carrier counter", async () => {
    const query = vi.fn().mockResolvedValue([{ value: 1n }]);
    await expect(nextTransportIdentifier({ $queryRaw: query } as never, "carrier")).resolves.toBe("CAR-000001");
    expect(query.mock.calls[0][1]).toBe("carrier");
  });
});
