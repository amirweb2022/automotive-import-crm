"use client";

import { useEffect, useId, useRef, useState } from "react";
import DatePicker, { type DateObject, type DatePickerRef } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import gregorian from "react-date-object/calendars/gregorian";
import english from "react-date-object/locales/gregorian_en";
import CalendarDate from "react-date-object";
import { CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import { instantToTehranDate } from "@/lib/date-only";

type Props = {
  value?: string | null; defaultValue?: string | null; onChange?: (value: string | null) => void;
  name?: string; id?: string; disabled?: boolean; required?: boolean; error?: boolean | string;
  minDate?: string | Date; maxDate?: string | Date; clearable?: boolean; placeholder?: string; className?: string;
};

function toPickerDate(value: string | Date) {
  const iso = value instanceof Date ? instantToTehranDate(value) : value.slice(0, 10);
  return new CalendarDate({ date: iso, format: "YYYY-MM-DD", calendar: gregorian, locale: english }).convert(persian, persian_fa);
}

export function JalaliDatePicker({ value, defaultValue, onChange, name, id, disabled, required, error, minDate, maxDate, clearable = false, placeholder = "انتخاب تاریخ", className }: Props) {
  const generatedId = useId();
  const pickerRef = useRef<DatePickerRef | null>(null);
  const [internal, setInternal] = useState(defaultValue ?? "");
  const current = value === undefined ? internal : value ?? "";
  const pickerValue = current ? toPickerDate(current) : "";
  const invalid = Boolean(error);
  const update = (date: DateObject | null) => {
    const next = date?.convert(gregorian, english).format("YYYY-MM-DD") ?? "";
    if (value === undefined) setInternal(next);
    onChange?.(next || null);
  };
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const setAttribute = (element: HTMLElement, name: string, value: string) => {
      if (element.getAttribute(name) !== value) element.setAttribute(name, value);
    };
    const enhanceCalendar = () => document.querySelectorAll<HTMLElement>(".rmdp-wrapper").forEach(dialog => {
      const grid = dialog.querySelector<HTMLElement>(".rmdp-day-picker");
      setAttribute(dialog, "aria-label", "Persian calendar");
      if (!grid) return;
      setAttribute(grid, "role", "grid");
      setAttribute(grid, "aria-label", "Days of month");
      grid.querySelectorAll<HTMLElement>(".rmdp-week").forEach(row => setAttribute(row, "role", "row"));
      grid.querySelectorAll<HTMLElement>(".rmdp-day:not(.rmdp-day-hidden)").forEach(cell => {
        setAttribute(cell, "role", "gridcell");
        setAttribute(cell, "tabindex", cell.classList.contains("rmdp-selected") || cell.classList.contains("rmdp-today") ? "0" : "-1");
        setAttribute(cell, "aria-selected", String(cell.classList.contains("rmdp-selected")));
        setAttribute(cell, "aria-disabled", String(cell.classList.contains("rmdp-disabled")));
        const label = cell.querySelector<HTMLElement>("span")?.getAttribute("aria-label") ?? cell.querySelector<HTMLElement>("span")?.textContent?.trim();
        if (label) setAttribute(cell, "aria-label", label);
      });
    });
    enhanceCalendar();
    const observer = new MutationObserver(enhanceCalendar);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "role", "aria-label", "aria-selected", "aria-disabled", "tabindex"] });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { pickerRef.current?.closeCalendar(); return; }
      const cell = (event.target as HTMLElement).closest<HTMLElement>('[role="gridcell"]');
      const grid = cell?.closest<HTMLElement>(".rmdp-day-picker");
      if (!cell || !grid) return;
      const cells = [...grid.querySelectorAll<HTMLElement>('[role="gridcell"]')];
      const direction = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" ? -7 : event.key === "ArrowDown" ? 7 : 0;
      if (direction) { event.preventDefault(); cells[Math.max(0, Math.min(cells.length - 1, cells.indexOf(cell) + direction))]?.focus(); }
      else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); cell.click(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => { observer.disconnect(); document.removeEventListener("keydown", onKeyDown); };
  }, [open]);
  return <div dir="rtl" className={cn("relative w-full", className)}>
    <DatePicker ref={pickerRef} id={id ?? generatedId} value={pickerValue} onChange={update} calendar={persian} locale={persian_fa} format="YYYY/MM/DD" calendarPosition="bottom-right" disabled={disabled} minDate={minDate ? toPickerDate(minDate) : undefined} maxDate={maxDate ? toPickerDate(maxDate) : undefined} mapDays={({ date, today, selectedDate, isSameDate }) => { const selected = selectedDate ? isSameDate(date, selectedDate as DateObject) : false; const isToday = isSameDate(date, today); const iso = date.convert(gregorian, english).format("YYYY-MM-DD"); const outOfBounds = Boolean((minDate && iso < (minDate instanceof Date ? instantToTehranDate(minDate) : minDate.slice(0, 10))) || (maxDate && iso > (maxDate instanceof Date ? instantToTehranDate(maxDate) : maxDate.slice(0, 10)))); return { "aria-label": iso, "aria-selected": selected, "aria-disabled": outOfBounds, tabIndex: selected || isToday ? 0 : -1, disabled: outOfBounds }; }} inputClass={cn("h-11 w-full rounded-xl border bg-white px-3 pe-10 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100", invalid ? "border-rose-400 focus:ring-rose-100" : "border-slate-200")} containerClassName="w-full" placeholder={placeholder} required={required} aria-invalid={invalid} onOpen={() => { setOpen(true); }} onClose={() => { setOpen(false); }} render={(displayValue, openCalendar) => <div className="relative flex items-center">
      <input id={id ?? generatedId} type="text" dir="ltr" inputMode="none" autoComplete="off" value={displayValue} readOnly onFocus={openCalendar} placeholder={placeholder} required={required} disabled={disabled} aria-invalid={invalid} aria-describedby={typeof error === "string" ? `${id ?? name ?? generatedId}-error` : undefined} className={cn("h-11 w-full rounded-xl border bg-white px-3 pe-10 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100", invalid ? "border-rose-400 focus:ring-rose-100" : "border-slate-200")} />
      <button type="button" aria-label="انتخاب تاریخ" aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={openCalendar} className="absolute end-1 inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"><CalendarDays aria-hidden="true" className="size-4" /></button>
    </div>} />
    {name && <input type="hidden" name={name} value={current} />}
    {typeof error === "string" && <small role="alert" id={`${id ?? name ?? generatedId}-error`} className="mt-1 block text-xs text-rose-700">{error}</small>}
    {open && clearable && !required && current && <button type="button" data-testid="jalali-date-clear" disabled={disabled} onClick={() => update(null)} className="absolute bottom-2 start-2 z-[101] rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">پاک کردن تاریخ</button>}
  </div>;
}
