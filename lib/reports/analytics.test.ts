import { describe, expect, it } from "vitest";
import { isArrivalOverdue, stageObservations, summarizeStages, windowStageObservations } from "./analytics";

const date = (day: number) => new Date(`2026-11-${String(day).padStart(2, "0")}T00:00:00Z`);

describe("report analytics", () => {
  it("uses only chronological valid recorded transitions and current stage for ongoing duration", () => {
    const observations = stageObservations([
      { id: "a", fromStatus: null, toStatus: "RECEIVED", occurredAt: date(1) },
      { id: "b", fromStatus: "RECEIVED", toStatus: "AT_SEA", occurredAt: date(4) },
      { id: "invalid", fromStatus: "WRONG", toStatus: "BAD", occurredAt: date(5) },
    ], "AT_SEA", date(9));
    expect(observations).toEqual([
      { status: "RECEIVED", kind: "completed", durationMs: 3 * 86400_000 },
      { status: "AT_SEA", kind: "ongoing", durationMs: 5 * 86400_000 },
    ]);
  });

  it("withholds stage statistics until five valid observations exist", () => {
    expect(summarizeStages(Array.from({ length: 4 }, () => ({ status: "AT_SEA", kind: "completed" as const, durationMs: 100 }))).at(0)?.sufficient).toBe(false);
    expect(summarizeStages(Array.from({ length: 5 }, () => ({ status: "AT_SEA", kind: "completed" as const, durationMs: 100 }))).at(0)?.sufficient).toBe(true);
  });

  it("does not treat a missing arrival as proof of non-arrival and excludes null ETAs", () => {
    expect(isArrivalOverdue(null, null, date(10))).toBe(false);
    expect(isArrivalOverdue(date(2), null, date(10))).toBe(true);
    expect(isArrivalOverdue(date(2), date(3), date(10))).toBe(false);
    expect(isArrivalOverdue(date(2), date(1), date(10))).toBe(true);
  });

  it("clips stage observations to the requested window using persisted entry and exit events", () => {
    const observations = windowStageObservations([
      { id: "a", fromStatus: null, toStatus: "AT_SEA", occurredAt: date(1) },
      { id: "b", fromStatus: "AT_SEA", toStatus: "UNLOADED", occurredAt: date(8) },
    ], "UNLOADED", date(4), date(10));
    expect(observations).toEqual([
      { status: "AT_SEA", kind: "completed", durationMs: 4 * 86400_000 },
      { status: "UNLOADED", kind: "ongoing", durationMs: 2 * 86400_000 },
    ]);
  });

  it("marks a transition completed when its recorded exit falls after the analysis window", () => {
    expect(windowStageObservations([
      { id: "entry", fromStatus: null, toStatus: "AT_SEA", occurredAt: date(1) },
      { id: "exit", fromStatus: "AT_SEA", toStatus: "UNLOADED", occurredAt: date(8) },
    ], "UNLOADED", date(3), date(6))).toEqual([
      { status: "AT_SEA", kind: "completed", durationMs: 3 * 86400_000 },
    ]);
  });

  it("does not fabricate ongoing time from missing history and rejects empty windows", () => {
    expect(windowStageObservations([], "AT_SEA", date(3), date(6))).toEqual([]);
    expect(windowStageObservations([{ id: "entry", fromStatus: null, toStatus: "AT_SEA", occurredAt: date(1) }], "OTHER", date(3), date(6))).toEqual([]);
    expect(windowStageObservations([{ id: "entry", fromStatus: null, toStatus: "AT_SEA", occurredAt: date(1) }], "AT_SEA", date(6), date(3))).toEqual([]);
  });
});
