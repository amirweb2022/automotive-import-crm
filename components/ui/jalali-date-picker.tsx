"use client";

import { useEffect, useId, useRef, useState } from "react";
import { DayPicker, faIR } from "@daypicker/persian";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { controlClassName } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Props = {
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
  name?: string;
  id?: string;
  disabled?: boolean;
  required?: boolean;
  error?: boolean | string;
  minDate?: string | Date;
  maxDate?: string | Date;
  clearable?: boolean;
  placeholder?: string;
  className?: string;
};

const persianNumber = new Intl.NumberFormat("fa-IR", { useGrouping: false });
const monthFormat = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { month: "long", calendar: "persian", timeZone: "UTC" });

function parseDate(value?: string | Date | null): Date | undefined {
  if (!value) return undefined;
  if (value instanceof Date) return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate(), 12));
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return undefined;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  return date.getUTCFullYear() === Number(match[1]) && date.getUTCMonth() === Number(match[2]) - 1 && date.getUTCDate() === Number(match[3]) ? date : undefined;
}

function serializeDate(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function formatJalali(date?: Date) {
  if (!date) return "";
  const parts = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", { calendar: "persian", numberingSystem: "latn", timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date);
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  return `${persianNumber.format(part("year"))}/${persianNumber.format(part("month")).padStart(2, "۰")}/${persianNumber.format(part("day")).padStart(2, "۰")}`;
}

export function JalaliDatePicker({ value, defaultValue, onChange, name, id, disabled, required, error, minDate, maxDate, clearable = false, placeholder = "انتخاب تاریخ", className }: Props) {
  const generatedId = useId();
  const triggerId = id ?? generatedId;
  const [internal, setInternal] = useState<string | null>(defaultValue ?? null);
  const selectedValue = value === undefined ? internal : value;
  const selected = parseDate(selectedValue);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState<Date>(() => selected ?? parseDate(minDate) ?? new Date());
  const rootRef = useRef<HTMLDivElement>(null);
  const invalid = Boolean(error);
  const change = (next: string | null) => {
    if (value === undefined) setInternal(next);
    onChange?.(next);
  };
  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [open]);

  return <div ref={rootRef} className={cn("relative w-full", className)} dir="rtl">
    <div className="relative">
      <button id={triggerId} type="button" role="combobox" aria-haspopup="dialog" aria-expanded={open} aria-controls={`${triggerId}-calendar`} aria-invalid={invalid || undefined} disabled={disabled} aria-required={required || undefined} onClick={() => setOpen((current) => !current)} onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); if (event.key === "ArrowDown" && !open) { event.preventDefault(); setOpen(true); } }} className={cn(controlClassName, "text-start", "cursor-pointer", "pe-10", "disabled:cursor-not-allowed")}>
        {selected ? formatJalali(selected) : <span className="text-slate-400">{placeholder}</span>}
      </button>
      <CalendarDays aria-hidden="true" className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
    </div>
    {name && <input type="hidden" name={name} value={selectedValue ?? ""} />}
    {typeof error === "string" && <p className="mt-1.5 text-xs text-rose-700" role="alert">{error}</p>}
    {open && <div id={`${triggerId}-calendar`} role="dialog" aria-label="انتخاب تاریخ" className="absolute end-0 top-[calc(100%+8px)] z-[100] rounded-xl border border-slate-200 bg-white p-3 shadow-lg" onKeyDown={(event) => { if (event.key === "Escape") { setOpen(false); document.getElementById(triggerId)?.focus(); } }}>
      <DayPicker mode="single" selected={selected} onSelect={(date) => { if (date) { change(serializeDate(date)); setMonth(date); setOpen(false); document.getElementById(triggerId)?.focus(); } }} month={month} onMonthChange={setMonth} locale={faIR} dir="rtl" numerals="arabext" weekStartsOn={6} startMonth={parseDate(minDate)} endMonth={parseDate(maxDate)} disabled={[...(minDate ? [{ before: parseDate(minDate)! }] : []), ...(maxDate ? [{ after: parseDate(maxDate)! }] : [])]} className="text-sm text-slate-700" classNames={{ root: "w-full", months: "flex flex-col", month: "space-y-3", month_caption: "relative flex h-9 items-center justify-center", caption_label: "text-sm font-semibold text-slate-900", nav: "flex items-center gap-1", button_previous: "absolute start-0 inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500", button_next: "absolute end-0 inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500", month_grid: "w-full border-collapse", weekdays: "flex", week: "mt-1 flex w-full", day: "size-9 p-0 text-center", day_button: "size-9 rounded-lg text-sm hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 aria-selected:bg-indigo-600 aria-selected:text-white", today: "font-bold text-indigo-700 underline decoration-indigo-300 underline-offset-4", outside: "text-slate-300", disabled: "cursor-not-allowed text-slate-300 line-through", selected: "bg-indigo-600 text-white" }} components={{ PreviousMonthButton: () => <ChevronRight className="size-4" aria-hidden="true" />, NextMonthButton: () => <ChevronLeft className="size-4" aria-hidden="true" /> }} />
      {clearable && !required && <div className="mt-3 flex justify-between border-t border-slate-100 pt-3"><button type="button" className="rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" onClick={() => { change(null); setOpen(false); document.getElementById(triggerId)?.focus(); }}><X className="me-1 inline size-3.5"/>پاک کردن</button><span className="text-xs text-slate-500">{monthFormat.format(month)}</span></div>}
    </div>}
  </div>;
}

