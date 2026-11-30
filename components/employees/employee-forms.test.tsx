import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import { EmployeeCreateForm, EmployeeDetailActions } from "./employee-forms";

describe("employee password form limits", () => {
  it("sets the 4–12 character limits on account creation", () => {
    render(<EmployeeCreateForm />);
    const password = screen.getByLabelText(/گذرواژه/);

    expect(password).toHaveAttribute("minLength", "4");
    expect(password).toHaveAttribute("maxLength", "12");
  });

  it("sets the same limits on password reset", () => {
    render(<EmployeeDetailActions employee={{ id: "e1", fullName: "Employee", role: "EMPLOYEE", isActive: true }} currentId="admin" />);
    const password = screen.getByLabelText(/گذرواژه جدید/);

    expect(password).toHaveAttribute("minLength", "4");
    expect(password).toHaveAttribute("maxLength", "12");
  });
});
