import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

import { SmsTemplateActivation } from "./template-activation";

describe("SMS template activation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
  });

  it("refreshes the current route through Next after successful activation", async () => {
    render(<SmsTemplateActivation id="template-1" />);
    await userEvent.click(screen.getByRole("button", { name: "فعال‌سازی نسخه" }));

    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(fetch).toHaveBeenCalledWith("/api/sms/templates/template-1", expect.objectContaining({ method: "PATCH" }));
  });
});
