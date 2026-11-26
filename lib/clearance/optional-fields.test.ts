import { describe, expect, it } from "vitest";
import { startClearanceSchema, stepDefinitionSchema, updateStepSchema } from "./validation";

describe("optional clearance form fields", () => {
  it("normalizes blank optional descriptions and notes to null", () => {
    expect(stepDefinitionSchema.parse({ name: "Inspection", description: "  ", sortOrder: 0, isRequired: false, isActive: true }).description).toBeNull();
    expect(updateStepSchema.parse({ action: "complete", notes: "  " }).notes).toBeNull();
  });

  it("still rejects an empty required step name", () => {
    expect(stepDefinitionSchema.safeParse({ name: " ", sortOrder: 0, isRequired: false, isActive: true }).success).toBe(false);
  });

  it("normalizes an empty optional assignee control to null", () => {
    expect(startClearanceSchema.parse({ shipmentCaseId: "case-1", assignedEmployeeId: "" }).assignedEmployeeId).toBeNull();
  });
});
