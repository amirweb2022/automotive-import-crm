import { describe, expect, it } from "vitest";
import { serializeTemplateEditor } from "./token-editor";

describe("SMS template token editor serialization", () => {
  it("preserves source placeholder keys while reading Persian text and atomic tokens", () => {
    const editor = document.createElement("div");
    editor.append(document.createTextNode("سلام "));
    const token = document.createElement("span"); token.dataset.templateVariable = "customerName"; token.textContent = "نام مشتری";
    editor.append(token, document.createTextNode("، خودرو "));
    const second = document.createElement("span"); second.dataset.templateVariable = "vehicleIdentifier"; second.textContent = "شناسه خودرو";
    editor.append(second);
    expect(serializeTemplateEditor(editor)).toBe("سلام {{customerName}}، خودرو {{vehicleIdentifier}}");
  });
});
