"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { vehicleInputSchema, type VehicleInput, type VehicleInputFormData } from "@/lib/vehicles/validation";
import { Input, Textarea } from "@/components/ui/input";
import { VehicleRelatedFields, type VehicleRelatedValues } from "@/components/vehicles/vehicle-related-fields";

export function VehicleForm({ onSuccess }: { onSuccess?: (id: string) => void }) {
  const router = useRouter();
  const [serverError, setServerError] = useState("");
  const [related, setRelated] = useState<VehicleRelatedValues>({ createShipmentCase: false });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<VehicleInputFormData, unknown, VehicleInput>({ resolver: zodResolver(vehicleInputSchema), defaultValues: { chassisSuffix: "", manufacturer: "", model: "", modelYear: new Date().getFullYear(), exteriorColor: "", notes: "" } });
  async function submit(values: VehicleInput) {
    setServerError("");
    try {
      const response = await fetch("/api/vehicles/intake", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...values, ...related }) });
      const body = await response.json();
      if (!response.ok) { setServerError(body.error?.message ?? "ثبت خودرو ناموفق بود."); return; }
      if (onSuccess) onSuccess(body.data.id); else router.push(`/vehicles/${body.data.id}`);
    } catch { setServerError("ارتباط با سامانه برقرار نشد. دوباره تلاش کنید."); }
  }
  return <form className="grid gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" onSubmit={handleSubmit(submit)} noValidate dir="rtl">
    {serverError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{serverError}</p>}
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="شش رقم پایانی شماره شاسی" required error={errors.chassisSuffix?.message}><Input dir="ltr" inputMode="numeric" maxLength={6} autoComplete="off" {...register("chassisSuffix")} aria-invalid={!!errors.chassisSuffix} /></Field>
      <Field label="سازنده / برند" error={errors.manufacturer?.message}><Input {...register("manufacturer")} aria-invalid={!!errors.manufacturer} /></Field>
      <Field label="مدل" error={errors.model?.message}><Input {...register("model")} aria-invalid={!!errors.model} /></Field>
      <Field label="سال ساخت" error={errors.modelYear?.message}><Input type="number" {...register("modelYear", { valueAsNumber: true })} aria-invalid={!!errors.modelYear} /></Field>
      <Field label="رنگ بدنه"><Input {...register("exteriorColor")} /></Field>
      <Field label="یادداشت" error={errors.notes?.message}><Textarea rows={4} {...register("notes")} aria-invalid={!!errors.notes} /></Field>
    </div>
    <VehicleRelatedFields onChange={setRelated} />
    <div className="flex flex-wrap gap-2"><button className="inline-flex min-h-10 items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50" disabled={isSubmitting}>{isSubmitting ? "در حال ثبت…" : "ثبت خودرو"}</button><button type="button" className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600" onClick={() => router.push("/vehicles")}>انصراف</button></div>
  </form>;
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: React.ReactNode }) {
  return <label className="grid content-start gap-2 text-sm font-medium text-slate-700"><span>{label}{required && <span className="text-rose-600" aria-label="الزامی"> *</span>}</span>{children}{error && <small className="text-xs font-normal text-rose-700">{error === "Invalid input" ? "مقدار واردشده معتبر نیست." : error}</small>}</label>;
}
