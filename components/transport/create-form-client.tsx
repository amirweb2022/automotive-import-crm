"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { JalaliDateTimePicker } from "@/components/jalali-date-time-picker";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

type FormKind = "cases" | "voyages" | "carriers" | "trips";
type FormConfig = { title: string; endpoint: string; fields: readonly (readonly [string, string, string?])[] };
const destinations = ["Jolfa", "Amirabad", "Bandar Anzali", "Khorramshahr", "Kish", "Qeshm"] as const;

export function CreateFormClient({ kind, config }: { kind: FormKind; config: FormConfig }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setFieldErrors({});
    const values = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {};
    for (const [name] of config.fields) {
      const value = String(values.get(name) ?? "").trim();
      if (name === "capacity") payload[name] = Number(value);
      else if (name === "estimatedArrivalAt" && kind === "cases") payload[name] = value || null;
      else if (["estimatedDepartureAt", "estimatedArrivalAt", "plannedDepartureAt"].includes(name)) payload[name] = value;
      else if (name === "notes" || name === "driverPhone") payload[name] = value || null;
      else payload[name] = value;
    }
    try {
      const response = await fetch(config.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const issues = result.error?.details;
        if (issues && typeof issues === "object") {
          const mapped: Record<string, string> = {};
          for (const [name, messages] of Object.entries(issues)) if (Array.isArray(messages) && messages.length) mapped[name] = "این مقدار معتبر نیست.";
          setFieldErrors(mapped);
          setError("برخی فیلدها معتبر نیستند. موارد مشخص‌شده را بررسی کنید.");
        } else setError("ثبت اطلاعات انجام نشد. ورودی‌ها را بررسی و دوباره تلاش کنید.");
        return;
      }
      const item = result.data;
      const target = kind === "cases" ? `/shipments/${item.id}` : kind === "voyages" ? `/voyages/${item.id}` : kind === "carriers" ? `/carriers/${item.id}` : `/carrier-trips/${item.id}`;
      router.push(target);
      router.refresh();
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.");
    } finally { setBusy(false); }
  }
  return <section className="mx-auto grid w-full max-w-3xl gap-5 px-4 py-6 sm:px-6" dir="rtl"><h1 className="text-2xl font-bold text-slate-950">{config.title}</h1><Card><form className="grid gap-5" onSubmit={submit} aria-busy={busy}>
    {config.fields.map(([name,title,type]) => <label key={name} className="grid gap-2 text-sm font-medium text-slate-700"><span>{title}</span>{type === "textarea" ? <Textarea name={name} rows={4}/> : type === "select" || type === "responsibility" ? <Select name={name} required={type === "select"} defaultValue=""><option value="" disabled>یک گزینه انتخاب کنید</option>{(type === "responsibility" ? [{ value: "CUSTOMER", label: "مشتری" }, { value: "COMPANY", label: "شرکت" }] : destinations.map(value => ({ value, label: value }))).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</Select> : type === "datetime-local" ? <JalaliDateTimePicker name={name} required={!(kind === "cases" && name === "estimatedArrivalAt")}/> : <Input name={name} type={type || "text"} required={!(kind === "cases" && name === "clearanceResponsibility") && !(kind === "carriers" && name === "driverPhone")}/ >}{fieldErrors[name] && <span className="text-sm text-rose-700" role="alert">{fieldErrors[name]}</span>}</label>)}
    {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}<Button disabled={busy}>{busy ? "در حال ثبت…" : "ثبت اطلاعات"}</Button>
  </form></Card></section>;
}
