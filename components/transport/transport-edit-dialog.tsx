"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import { Select } from "@/components/ui/select";
import { destinationLabel } from "@/lib/transport/presentation";
import { useToast } from "@/components/ui/toast-provider";
import { CaseMultiSelector } from "@/components/transport/case-multi-selector";

type Kind = "voyages" | "carriers" | "trips";
type DateValue = string | Date | null;
type RecordData = { id: string; identifier?: string; vesselName?: string; estimatedDepartureAt?: DateValue; estimatedArrivalAt?: DateValue; actualDepartureAt?: DateValue; registrationPlate?: string; driverName?: string; driverPhone?: string | null; capacity?: number; isActive?: boolean; notes?: string | null; destination?: string; plannedDepartureAt?: DateValue };
const destinations = ["Jolfa", "Amirabad", "Bandar Anzali", "Khorramshahr", "Kish", "Qeshm"];
const dateValue = (value?: DateValue) => value ? value instanceof Date ? value.toISOString().slice(0, 10) : value.slice(0, 10) : "";

export function TransportEditDialog({ kind, record }: { kind: Kind; record: RecordData }) {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const router = useRouter(); const toast = useToast();
  const locked = (kind === "voyages" || kind === "trips") && Boolean(record.actualDepartureAt);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setBusy(true); setError(""); const form = new FormData(event.currentTarget);
    const data: Record<string, unknown> = kind === "voyages" ? { vesselName: form.get("vesselName"), estimatedDepartureAt: form.get("estimatedDepartureAt"), estimatedArrivalAt: form.get("estimatedArrivalAt"), notes: form.get("notes") || "" } : kind === "carriers" ? { registrationPlate: form.get("registrationPlate"), driverName: form.get("driverName"), driverPhone: form.get("driverPhone") || "", capacity: Number(form.get("capacity")), isActive: form.get("isActive") === "on", notes: form.get("notes") || "" } : { destination: form.get("destination"), plannedDepartureAt: form.get("plannedDepartureAt"), estimatedArrivalAt: form.get("estimatedArrivalAt"), notes: form.get("notes") || "" };
    const shipmentCaseIds = form.getAll("shipmentCaseIds").map(value => String(value).trim()).filter(Boolean);
    if (shipmentCaseIds.length && (kind === "voyages" || kind === "trips")) data.shipmentCaseIds = shipmentCaseIds;
    try { const response = await fetch(`/${kind === "trips" ? "api/carrier-trips" : `api/${kind}`}/${record.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }); const result = await response.json(); if (!response.ok) { setError(result.error?.message ?? "ذخیره تغییرات انجام نشد."); return; } setOpen(false); toast.success("تغییرات با موفقیت ذخیره شد."); router.refresh(); }
    catch { setError("ارتباط با سرور برقرار نشد."); } finally { setBusy(false); }
  }
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant="secondary" size="sm" disabled={locked} title={locked ? "پس از حرکت قابل ویرایش نیست" : undefined}>ویرایش</Button></DialogTrigger><DialogContent dir="rtl" aria-describedby={`transport-edit-${record.id}`}><DialogHeader><div><DialogTitle>ویرایش {kind === "voyages" ? "سفر دریایی" : kind === "carriers" ? "خودروبر" : "سفر زمینی"}</DialogTitle><DialogDescription id={`transport-edit-${record.id}`}>شناسه‌های تولیدشده قابل ویرایش نیستند.</DialogDescription></div><DialogClose asChild><Button variant="ghost" size="sm">بستن</Button></DialogClose></DialogHeader><form className="grid gap-4" onSubmit={event => void submit(event)}>
    {kind === "voyages" && <><label className="grid gap-2 text-sm font-medium">نام شناور<Input name="vesselName" defaultValue={record.vesselName} required maxLength={160}/></label><label className="grid gap-2 text-sm font-medium">حرکت تخمینی<JalaliDatePicker name="estimatedDepartureAt" defaultValue={dateValue(record.estimatedDepartureAt)} required/></label><label className="grid gap-2 text-sm font-medium">رسیدن تخمینی<JalaliDatePicker name="estimatedArrivalAt" defaultValue={dateValue(record.estimatedArrivalAt)} required/></label>{!locked && <CaseMultiSelector name="shipmentCaseIds" label="افزودن پرونده‌های واجد شرایط" endpoint="/api/transport-select/voyage-cases"/>}</>}
    {kind === "carriers" && <><label className="grid gap-2 text-sm font-medium">شماره پلاک<Input name="registrationPlate" defaultValue={record.registrationPlate} required maxLength={40}/></label><label className="grid gap-2 text-sm font-medium">نام راننده<Input name="driverName" defaultValue={record.driverName} required maxLength={160}/></label><label className="grid gap-2 text-sm font-medium">شماره تماس<Input name="driverPhone" defaultValue={record.driverPhone ?? ""} maxLength={40}/></label><label className="grid gap-2 text-sm font-medium">ظرفیت<Input name="capacity" type="number" min={1} max={100} defaultValue={record.capacity} required/></label><label className="flex items-center gap-2 text-sm"><input name="isActive" type="checkbox" defaultChecked={record.isActive}/> خودروبر فعال باشد</label></>}
    {kind === "trips" && <><label className="grid gap-2 text-sm font-medium">مقصد<Select name="destination" defaultValue={record.destination} required>{destinations.map(destination=><option key={destination} value={destination}>{destinationLabel(destination)}</option>)}</Select></label><label className="grid gap-2 text-sm font-medium">حرکت برنامه‌ریزی‌شده<JalaliDatePicker name="plannedDepartureAt" defaultValue={dateValue(record.plannedDepartureAt)} required/></label><label className="grid gap-2 text-sm font-medium">رسیدن تخمینی<JalaliDatePicker name="estimatedArrivalAt" defaultValue={dateValue(record.estimatedArrivalAt)} required/></label>{!locked && <CaseMultiSelector name="shipmentCaseIds" label="افزودن پرونده‌های واجد شرایط"/>}</>}
    <label className="grid gap-2 text-sm font-medium">یادداشت<Textarea name="notes" defaultValue={record.notes ?? ""} maxLength={5000}/></label>{error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}<Button disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره تغییرات"}</Button></form></DialogContent></Dialog>;
}
