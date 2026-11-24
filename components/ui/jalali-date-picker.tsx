"use client";

import { useId, useState } from "react";
import DatePicker, { type DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import { CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  value?: string | null; defaultValue?: string | null; onChange?: (value: string | null) => void;
  name?: string; id?: string; disabled?: boolean; required?: boolean; error?: boolean | string;
  minDate?: string | Date; maxDate?: string | Date; clearable?: boolean; placeholder?: string; className?: string;
};

function isoDate(value?: string | Date | null): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(`${value.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? "" : `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,"0")}-${String(date.getUTCDate()).padStart(2,"0")}`;
}

export function JalaliDatePicker({ value, defaultValue, onChange, name, id, disabled, required, error, minDate, maxDate, clearable = false, placeholder = "انتخاب تاریخ", className }: Props) {
  const generatedId = useId();
  const [internal, setInternal] = useState(defaultValue ?? "");
  const current = value === undefined ? internal : value ?? "";
  const invalid = Boolean(error);
  const update = (date: DateObject | null) => {
    const next = date ? isoDate(date.toDate()) : "";
    if (value === undefined) setInternal(next);
    onChange?.(next || null);
  };
  const [open, setOpen] = useState(false);
  return <div dir="rtl" className={cn("relative w-full", className)}>
    <DatePicker id={id ?? generatedId} value={current || ""} onChange={update} calendar={persian} locale={persian_fa} format="YYYY/MM/DD" calendarPosition="bottom-right" disabled={disabled} minDate={minDate || undefined} maxDate={maxDate || undefined} inputClass={cn("h-11 w-full rounded-xl border bg-white px-3 pe-10 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100", invalid ? "border-rose-400 focus:ring-rose-100" : "border-slate-200")} containerClassName="w-full" placeholder={placeholder} required={required} aria-invalid={invalid} onOpen={() => { setOpen(true); }} onClose={() => { setOpen(false); }} render={(displayValue, openCalendar, handleValueChange) => <div className="relative flex items-center">
      <input id={id ?? generatedId} type="text" dir="ltr" inputMode="numeric" autoComplete="off" value={displayValue} onChange={handleValueChange} onFocus={openCalendar} placeholder={placeholder} required={required} disabled={disabled} aria-invalid={invalid} aria-describedby={typeof error === "string" ? `${id ?? name ?? generatedId}-error` : undefined} className={cn("h-11 w-full rounded-xl border bg-white px-3 pe-10 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100", invalid ? "border-rose-400 focus:ring-rose-100" : "border-slate-200")} />
      <button type="button" aria-label="انتخاب تاریخ" aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={openCalendar} className="absolute end-1 inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"><CalendarDays aria-hidden="true" className="size-4" /></button>
    </div>} />
    {name && <input type="hidden" name={name} value={current} />}
    {typeof error === "string" && <small role="alert" id={`${id ?? name ?? generatedId}-error`} className="mt-1 block text-xs text-rose-700">{error}</small>}
    {open && clearable && !required && current && <button type="button" data-testid="jalali-date-clear" disabled={disabled} onClick={() => update(null)} className="absolute bottom-2 start-2 z-[101] rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">پاک کردن تاریخ</button>}
  </div>;
}
