import { fireEvent, render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ToastProvider, useToast } from "./toast-provider";

function ToastActions() {
  const toast = useToast();
  return <div><button onClick={() => toast.error("Ø°Ø®ÛŒØ±Ù‡ Ø§Ù†Ø¬Ø§Ù… Ù†Ø´Ø¯.")}>error</button><button onClick={() => toast.success("Ø°Ø®ÛŒØ±Ù‡ Ø´Ø¯.")}>success</button></div>;
}

describe("ToastProvider", () => {
  it("announces errors as alerts and successes as status messages", () => {
    const { rerender, container } = render(<ToastProvider><ToastActions /></ToastProvider>);
    const view = within(container);
    fireEvent.click(view.getByText("error"));
    expect(view.getByRole("alert")).toHaveTextContent("Ø°Ø®ÛŒØ±Ù‡ Ø§Ù†Ø¬Ø§Ù… Ù†Ø´Ø¯.");
    rerender(<ToastProvider><ToastActions /></ToastProvider>);
    fireEvent.click(view.getByText("success"));
    expect(view.getByRole("status")).toHaveTextContent("Ø°Ø®ÛŒØ±Ù‡ Ø´Ø¯.");
  });
});
