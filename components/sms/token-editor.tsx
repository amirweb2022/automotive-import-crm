"use client";
import { useEffect, useRef } from "react";

export const templateVariables = [
  { key: "customerName", label: "نام مشتری" },
  { key: "vehicleIdentifier", label: "شناسه خودرو" },
  { key: "shipmentStatus", label: "وضعیت حمل" },
  { key: "eventDate", label: "تاریخ رویداد" },
] as const;

export function serializeTemplateEditor(root: HTMLElement): string {
  const read = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
    if (!(node instanceof HTMLElement)) return "";
    const key = node.dataset.templateVariable;
    if (key) return `{{${key}}}`;
    if (node.tagName === "BR") return "\n";
    return Array.from(node.childNodes).map(read).join("");
  };
  return Array.from(root.childNodes).map(read).join("");
}

function createToken(key: string, label: string, root: HTMLElement, onChange: (value: string) => void) {
  const token = document.createElement("span");
  token.contentEditable = "false"; token.dataset.templateVariable = key;
  token.className = "mx-1 inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-1 align-middle text-sm font-semibold text-indigo-800";
  const text = document.createElement("span"); text.textContent = label;
  const remove = document.createElement("button"); remove.type = "button"; remove.textContent = "×"; remove.setAttribute("aria-label", `حذف متغیر ${label}`); remove.className = "grid size-5 place-items-center rounded-full text-indigo-700 hover:bg-indigo-100 focus-visible:outline-2 focus-visible:outline-indigo-600";
  remove.addEventListener("click", event => { event.preventDefault(); token.remove(); onChange(serializeTemplateEditor(root)); root.focus(); });
  token.append(text, remove);
  return token;
}

export function SmsTokenEditor({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const editor = useRef<HTMLDivElement>(null);
  const savedRange = useRef<Range | null>(null);
  const hydrated = useRef(false);
  useEffect(() => {
    const root = editor.current;
    if (!root || hydrated.current) return;
    hydrated.current = true;
    if (!value) return;
    const labels = new Map<string, string>(templateVariables.map(variable => [variable.key, variable.label]));
    const pattern = /{{\s*([A-Za-z]+)\s*}}/g;
    let start = 0; let match: RegExpExecArray | null;
    while ((match = pattern.exec(value))) {
      if (match.index > start) root.append(document.createTextNode(value.slice(start, match.index)));
      const label = labels.get(match[1]);
      if (label) root.append(createToken(match[1], label, root, onChange));
      else root.append(document.createTextNode(match[0]));
      start = match.index + match[0].length;
    }
    if (start < value.length) root.append(document.createTextNode(value.slice(start)));
  }, [onChange, value]);
  function rememberSelection() {
    const selection = window.getSelection();
    if (selection?.rangeCount && editor.current?.contains(selection.anchorNode)) savedRange.current = selection.getRangeAt(0).cloneRange();
  }
  function insert(key: string, label: string) {
    const root = editor.current;
    if (!root) return;
    root.focus();
    const selection = window.getSelection();
    let range = savedRange.current;
    if (!range || !root.contains(range.startContainer)) {
      range = document.createRange(); range.selectNodeContents(root); range.collapse(false);
    }
    selection?.removeAllRanges(); selection?.addRange(range);
    const token = createToken(key, label, root, onChange);
    const trailingSpace = document.createTextNode("\u00a0");
    const fragment = document.createDocumentFragment(); fragment.append(token, trailingSpace);
    range.deleteContents(); range.insertNode(fragment); range.setStartAfter(trailingSpace); range.collapse(true);
    selection?.removeAllRanges(); selection?.addRange(range); savedRange.current = range.cloneRange();
    onChange(serializeTemplateEditor(root));
  }
  return <div className="grid gap-3" dir="rtl">
    <div className="flex flex-wrap gap-2" aria-label="متغیرهای قابل درج">{templateVariables.map(variable => <button key={variable.key} type="button" onMouseDown={event => event.preventDefault()} onClick={() => insert(variable.key, variable.label)} className="min-h-9 rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">{variable.label}</button>)}</div>
    <div ref={editor} role="textbox" aria-label="متن پیامک" aria-multiline="true" contentEditable suppressContentEditableWarning onInput={() => { if (editor.current) onChange(serializeTemplateEditor(editor.current)); }} onKeyUp={rememberSelection} onMouseUp={rememberSelection} onBlur={rememberSelection} className="min-h-32 rounded-xl border border-slate-300 bg-white p-3 text-sm leading-8 text-slate-900 outline-none focus-visible:border-indigo-500 focus-visible:ring-4 focus-visible:ring-indigo-100" style={{ unicodeBidi: "plaintext" }}>
    </div>
    <textarea className="sr-only" name="body" value={value} readOnly aria-hidden="true" tabIndex={-1} />
    <p className="text-xs leading-5 text-slate-500">متغیرها به‌صورت یکپارچه درج می‌شوند و با دکمه × کامل حذف می‌شوند.</p>
  </div>;
}
