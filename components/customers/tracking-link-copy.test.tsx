import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TrackingLinkCopy } from "./tracking-link-copy";

describe("tracking link copy action", () => {
  beforeEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("copies the complete URL and announces success", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(<TrackingLinkCopy token="permanent-token" />);

    expect(await screen.findByRole("link")).toHaveAttribute("href", `${window.location.origin}/track/permanent-token`);
    await fireEvent.click(screen.getByRole("button", { name: "کپی لینک" }));

    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/track/permanent-token`);
    expect(await screen.findByRole("status")).toHaveTextContent("لینک رهگیری کپی شد");
  });

  it("shows a Persian error when clipboard access fails", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    render(<TrackingLinkCopy token="token" />);

    await fireEvent.click(screen.getByRole("button", { name: "کپی لینک" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("کپی لینک انجام نشد. دسترسی مرورگر به کلیپ‌بورد را بررسی کنید.");
  });
});
