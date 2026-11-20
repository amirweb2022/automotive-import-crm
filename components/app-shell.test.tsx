import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppShell } from "./app-shell";

describe("application shell", () => {
  it("provides RTL navigation and the page content", () => {
    render(
      <AppShell>
        <h1>محتوای صفحه</h1>
      </AppShell>,
    );
    expect(screen.getByRole("navigation", { name: "ناوبری اصلی" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /خودروها/ })).toHaveAttribute("href", "/vehicles");
    expect(screen.getByRole("heading", { name: "محتوای صفحه" })).toBeInTheDocument();
  });
});
