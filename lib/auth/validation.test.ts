import { describe, expect, it } from "vitest";
import { employeePasswordResetSchema, employeeSchema, loginSchema, employeePasswordSchema } from "@/lib/auth/validation";

const employee = {
  fullName: "Test Employee",
  username: "test.employee",
  role: "EMPLOYEE" as const,
  isActive: true,
};

describe("employee password policy", () => {
  it.each([4, 12])("accepts a %i-character password for account creation and reset", (length) => {
    const password = "a".repeat(length);
    expect(employeePasswordSchema.safeParse(password).success).toBe(true);
    expect(employeePasswordResetSchema.safeParse({ password }).success).toBe(true);
    expect(employeeSchema.safeParse({ ...employee, password }).success).toBe(true);
  });

  it.each([3, 13])("rejects a %i-character password for account creation and reset", (length) => {
    const password = "a".repeat(length);
    expect(employeePasswordSchema.safeParse(password).success).toBe(false);
    expect(employeePasswordResetSchema.safeParse({ password }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...employee, password }).success).toBe(false);
  });

  it("keeps longer existing passwords valid at login", () => {
    expect(loginSchema.safeParse({ username: "existing", password: "a".repeat(20) }).success).toBe(true);
  });

  it("returns Persian guidance for both policy boundaries", () => {
    expect(employeePasswordSchema.safeParse("abc").error?.issues[0]?.message).toBe("گذرواژه باید دست‌کم ۴ نویسه داشته باشد.");
    expect(employeePasswordSchema.safeParse("a".repeat(13)).error?.issues[0]?.message).toBe("گذرواژه نباید بیش از ۱۲ نویسه باشد.");
  });
});
