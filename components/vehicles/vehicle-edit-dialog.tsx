"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast-provider";
import type { VehicleEditDTO } from "@/lib/vehicles/dto";
import { readJsonResponse } from "@/lib/http/response-json";

export function VehicleEditDialog({ vehicle }: { vehicle: VehicleEditDTO }) {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const router = useRouter(); const toast = useToast();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setBusy(true); setError(""); const values = new FormData(event.currentTarget);
    try { const response = await fetch(`/api/vehicles/${vehicle.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ manufacturer: values.get("manufacturer") || null, model: values.get("model") || null, modelYear: values.get("modelYear") ? Number(values.get("modelYear")) : null, exteriorColor: values.get("exteriorColor") || null, notes: values.get("notes") || null }) }); const result = await readJsonResponse<{ error?: { message?: string } }>(response); if (!response.ok) { setError(result?.error?.message ?? "ذخیره تغییرات انجام نشد."); return; } setOpen(false); toast.success("مشخصات خودرو با موفقیت ویرایش شد."); router.refresh(); }
    catch { setError("ارتباط با سرور برقرار نشد."); } finally { setBusy(false); }
  }
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant="secondary" size="sm">ویرایش</Button></DialogTrigger><DialogContent dir="rtl" aria-describedby={`vehicle-edit-${vehicle.id}`}><DialogHeader><div><DialogTitle>ویرایش خودرو</DialogTitle><DialogDescription id={`vehicle-edit-${vehicle.id}`}>شماره شاسی ثابت است؛ مشخصات خودرو را ویرایش کنید.</DialogDescription></div><DialogClose asChild><Button variant="ghost" size="sm">بستن</Button></DialogClose></DialogHeader><form className="grid gap-4" onSubmit={event => void submit(event)}><label className="grid gap-2 text-sm font-medium">سازنده<Input name="manufacturer" defaultValue={vehicle.manufacturer ?? ""} maxLength={100}/></label><label className="grid gap-2 text-sm font-medium">مدل<Input name="model" defaultValue={vehicle.model ?? ""} maxLength={100}/></label><label className="grid gap-2 text-sm font-medium">سال ساخت<Input name="modelYear" type="number" defaultValue={vehicle.modelYear ?? ""} min={1886} max={new Date().getFullYear()+1}/></label><label className="grid gap-2 text-sm font-medium">رنگ بدنه<Input name="exteriorColor" defaultValue={vehicle.exteriorColor ?? ""} maxLength={60}/></label><label className="grid gap-2 text-sm font-medium">یادداشت<Textarea name="notes" defaultValue={vehicle.notes ?? ""} maxLength={5000}/></label>{error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}<Button disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره تغییرات"}</Button></form></DialogContent></Dialog>;
}
