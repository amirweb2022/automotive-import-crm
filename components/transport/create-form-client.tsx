"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { RecordSelector } from "@/components/transport/record-selector";
import { CaseMultiSelector, type CaseOption } from "@/components/transport/case-multi-selector";
import { VehicleMultiSelector } from "@/components/transport/vehicle-multi-selector";
import type { FormKind, FormConfig } from "@/components/transport/form-config";
import { destinationLabel } from "@/lib/transport/presentation";

const destinations = ["Jolfa", "Amirabad", "Bandar Anzali", "Khorramshahr", "Kish", "Qeshm"] as const;

export function CreateFormClient({ kind, config, onSuccess, embedded = false, initialCaseSelection = [] }: { kind: FormKind; config: FormConfig; onSuccess?: (id: string) => void; embedded?: boolean; initialCaseSelection?: CaseOption[] }) {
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
      if (name === "shipmentCaseIds" || name === "vehicleIds") {
        const ids = values.getAll(name).map(value => String(value).trim()).filter(Boolean);
        if (!ids.length && config.fields.find(([fieldName]) => fieldName === name)?.[2] === "case-multi-selector-optional") continue;
        if (!ids.length) {
          setFieldErrors({ [name]: "حداقل یک مورد انتخاب کنید." }); setError("انتخاب خودرو الزامی است."); setBusy(false); return;
        }
        payload[name] = ids;
        continue;
      }
      const value = String(values.get(name) ?? "").trim();
      if ((name === "vehicleId" || name === "carrierId") && !value) {
        setFieldErrors({ [name]: "یک مورد را جست‌وجو و انتخاب کنید." }); setError("انتخاب مورد الزامی است."); setBusy(false); return;
      }
      if (name === "capacity") payload[name] = Number(value);
      else if (name === "estimatedArrivalAt" && kind === "cases") payload[name] = value || null;
      else if (["estimatedDepartureAt", "estimatedArrivalAt", "plannedDepartureAt"].includes(name)) payload[name] = value;
      else if (name === "notes" || name === "driverPhone") payload[name] = value;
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
      if (onSuccess) onSuccess(item.id); else router.push(target);
      router.refresh();
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.");
    } finally { setBusy(false); }
  }
  const form = <form className="grid gap-5" onSubmit={submit} aria-busy={busy}>
    {config.fields.map(([name,title,type]) => <div key={name} className="grid gap-2 text-sm font-medium text-slate-700">{type === "vehicle-selector" ? <RecordSelector name={name} label={title} endpoint="/api/transport-select/vehicles" hint="جست‌وجو بر اساس شماره شاسی یا مدل"/> : type === "vehicle-multi-selector" ? <VehicleMultiSelector name={name} label={title}/> : type === "carrier-selector" ? <RecordSelector name={name} label={title} endpoint="/api/transport-select/carriers" hint="جست‌وجو بر اساس شناسه، پلاک یا راننده"/> : type === "case-multi-selector" || type === "case-multi-selector-optional" ? <CaseMultiSelector name={name} label={title} initialSelection={name === "shipmentCaseIds" ? initialCaseSelection : []}/> : <label className="grid gap-2"><span>{title}</span>{type === "textarea" ? <Textarea name={name} rows={4}/> : type === "select" || type === "responsibility" ? <Select name={name} required={type === "select"} defaultValue=""><option value="" disabled>یک گزینه انتخاب کنید</option>{(type === "responsibility" ? [{ value: "CUSTOMER", label: "مشتری" }, { value: "COMPANY", label: "شرکت" }] : destinations.map(value => ({ value, label: destinationLabel(value) }))).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</Select> : type === "date-only" ? <JalaliDatePicker name={name} required={!(kind === "cases" && name === "estimatedArrivalAt")}/> : <Input name={name} type={type || "text"} required={!(kind === "cases" && name === "clearanceResponsibility") && !(kind === "carriers" && name === "driverPhone")}/>}</label>}{fieldErrors[name] && <span className="text-sm text-rose-700" role="alert">{fieldErrors[name]}</span>}</div>)}
    {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}<Button disabled={busy}>{busy ? "در حال ثبت…" : "ثبت اطلاعات"}</Button>
  </form>;
  return embedded ? <div dir="rtl">{form}</div> : <section className="mx-auto grid w-full max-w-3xl gap-5 px-4 py-6 sm:px-6" dir="rtl"><h1 className="text-2xl font-bold text-slate-950">{config.title}</h1><Card>{form}</Card></section>;
}
