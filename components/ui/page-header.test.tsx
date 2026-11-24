import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PageHeader } from "@/components/ui/page-header";

describe("PageHeader", () => {
  it("presents a page title, supporting text, and optional actions in an RTL header", () => {
    render(
      <PageHeader
        eyebrow="مدیریت عملیات"
        title="پرونده‌های حمل"
        description="پیگیری وضعیت پرونده‌ها"
        actions={<button>پرونده جدید</button>}
      />,
    );

    expect(screen.getByRole("heading", { level: 1, name: "پرونده‌های حمل" })).toBeInTheDocument();
    expect(screen.getByText("مدیریت عملیات")).toBeInTheDocument();
    expect(screen.getByText("پیگیری وضعیت پرونده‌ها")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "پرونده جدید" })).toBeInTheDocument();
    expect(screen.getByRole("banner")).toHaveAttribute("dir", "rtl");
  });
});
