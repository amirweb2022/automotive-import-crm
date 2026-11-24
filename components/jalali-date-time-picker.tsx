"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { instantToJalaliParts, jalaliPartsFromText, jalaliPartsToInstant } from "@/lib/jalali";

type Props = { name?: string; value?: string; defaultValue?: string; onChange?: (iso: string) => void; required?: boolean; id?: string; timeZone?: "Asia/Tehran" };
const digits = (value: string) => value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));

export function JalaliDateTimePicker({ name, value, defaultValue, onChange, required, id, timeZone = "Asia/Tehran" }: Props) {
  const [internal, setInternal] = useState(() => value ?? (defaultValue ? defaultValue : ""));
  const current = value === undefined ? internal : value;
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(() => current ? serialize(instantToJalaliParts(current, timeZone)) : "");
  function update(raw: string) {
    const normalized = digits(raw);
    setDraft(normalized);
    if (!normalized) { if (required) { setError("تاریخ و زمان الزامی است."); return; } setError(""); setValue(""); return; }
    const parts = jalaliPartsFromText(normalized);
    if (!parts) { setError("تاریخ و زمان را به شکل YYYY-MM-DDTHH:mm وارد کنید."); return; }
    try {
      const iso = jalaliPartsToInstant(parts, timeZone).toISOString();
      setError("");
      setValue(iso);
    } catch {
      setError("تاریخ یا زمان انتخاب‌شده معتبر نیست.");
    }
  }
  function setValue(next: string) { if (value === undefined) setInternal(next); onChange?.(next); }
  return <span className="relative block w-full">
    <input id={id} type="text" inputMode="numeric" dir="ltr" value={draft} onChange={(event) => update(event.target.value)} placeholder="۱۴۰۵-۰۱-۰۱T۱۲:۰۰" aria-invalid={Boolean(error)} aria-describedby={error ? `${id ?? name ?? "jalali"}-error` : undefined} required={required} className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 pe-10 text-sm text-slate-900 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 aria-invalid:border-rose-500 aria-invalid:focus:ring-rose-100" onInvalid={(event) => { if (!current) { setError("تاریخ و زمان الزامی است."); event.preventDefault(); } }} />
    <CalendarDays aria-hidden="true" className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
    {name && <input type="hidden" name={name} value={current} />}
    {error && <small role="alert" id={`${id ?? name ?? "jalali"}-error`} className="mt-1 block text-xs leading-5 text-rose-700">{error}</small>}
  </span>;
}

function serialize(parts: ReturnType<typeof instantToJalaliParts>) { return `${parts.year}-${String(parts.month).padStart(2,"0")}-${String(parts.day).padStart(2,"0")}T${String(parts.hour).padStart(2,"0")}:${String(parts.minute).padStart(2,"0")}`; }

