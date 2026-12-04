import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
const { pathname } = vi.hoisted(() => ({ pathname: { value: "/" } }));
vi.mock("next/link", () => ({ default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => <a href={href} {...props}>{children}</a> }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.value, useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/components/shell-controls", () => ({ MobileMenu: () => null, ShellControls: () => null }));
import { AppShell, isPublicTrackingPath } from "./app-shell";

describe("application shell", () => {
  it("provides RTL navigation and the page content", () => {
    pathname.value = "/";
    render(<AppShell employee={{ fullName: "کارمند", role: "ADMIN" }}><h1>محتوای صفحه</h1></AppShell>);
    expect(screen.getByRole("navigation", { name: "\u0646\u0627\u0648\u0628\u0631\u06cc \u0627\u0635\u0644\u06cc" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /\u062e\u0648\u062f\u0631\u0648\u0647\u0627/ })).toHaveAttribute("href", "/vehicles");
    expect(screen.getByRole("link", { name: "لینک‌های رهگیری" })).toHaveAttribute("href", "/tracking-links");
    expect(screen.getAllByText("به‌زودی")).toHaveLength(2);
    expect(screen.getByRole("link", { name: /سفرهای دریایی/ })).toHaveAttribute("href", "/vessel-shipments");
    expect(screen.getByRole("button", { name: /حامل‌ها/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /سفرهای زمینی/ })).toBeDisabled();
    expect(screen.getByRole("heading", { name: "محتوای صفحه" })).toBeInTheDocument();
  });

  it("identifies the standalone public tracking route", () => {
    expect(isPublicTrackingPath("/track/customer-token")).toBe(true);
    expect(isPublicTrackingPath("/track")).toBe(false);
    expect(isPublicTrackingPath("/vehicles")).toBe(false);
  });

});
