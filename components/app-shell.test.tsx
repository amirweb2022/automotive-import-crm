import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/auth", () => ({ getCurrentEmployee: vi.fn().mockResolvedValue({ id: "e1", fullName: "\u06a9\u0627\u0631\u0645\u0646\u062f", role: "ADMIN" }) }));
vi.mock("next/link", () => ({ default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => <a href={href} {...props}>{children}</a> }));
vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/components/shell-controls", () => ({ MobileMenu: () => null, ShellControls: () => null }));
import { AppShell } from "./app-shell";

describe("application shell", () => {
  it("provides RTL navigation and the page content", async () => {
    const shell = await AppShell({ children: <h1>{"\\u0645\\u062d\\u062a\\u0648\\u0627\\u06cc \\u0635\\u0641\\u062d\\u0647"}</h1> });
    render(<>{shell}</>);
    expect(screen.getByRole("navigation", { name: "\u0646\u0627\u0648\u0628\u0631\u06cc \u0627\u0635\u0644\u06cc" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /\u062e\u0648\u062f\u0631\u0648\u0647\u0627/ })).toHaveAttribute("href", "/vehicles");
    expect(screen.getAllByText("به‌زودی")).toHaveLength(2);
    expect(screen.getByRole("link", { name: /سفرهای دریایی/ })).toHaveAttribute("href", "/vessel-shipments");
    expect(screen.getByRole("button", { name: /حامل‌ها/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /سفرهای زمینی/ })).toBeDisabled();
    expect(screen.getByRole("heading", { name: "\\u0645\\u062d\\u062a\\u0648\\u0627\\u06cc \\u0635\\u0641\\u062d\\u0647" })).toBeInTheDocument();
  });
});
