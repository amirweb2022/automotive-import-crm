"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { vehicleInputSchema, type VehicleInput } from "@/lib/vehicles/validation";

export function VehicleForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<VehicleInput>({ resolver: zodResolver(vehicleInputSchema), defaultValues: { vin: "", manufacturer: "", model: "", modelYear: new Date().getFullYear(), exteriorColor: "", notes: "" } });
  async function submit(values: VehicleInput) {
    setServerError("");
    try {
      const response = await fetch("/api/vehicles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
      const body = await response.json();
      if (!response.ok) { setServerError(body.error?.message ?? "ثبت خودرو ناموفق بود."); return; }
      router.push(`/vehicles/${body.data.id}`);
    } catch { setServerError("ارتباط با سامانه برقرار نشد. دوباره تلاش کنید."); }
  }
  return <form className="vehicle-form" onSubmit={handleSubmit(submit)} noValidate>
    {serverError && <p role="alert" className="form-alert">{serverError}</p>}
    <div className="form-grid">
      <Field label="شماره شاسی (VIN)" required error={errors.vin?.message}><input dir="ltr" autoCapitalize="characters" maxLength={17} {...register("vin")} aria-invalid={!!errors.vin} /></Field>
      <Field label="سازنده / برند" required error={errors.manufacturer?.message}><input {...register("manufacturer")} aria-invalid={!!errors.manufacturer} /></Field>
      <Field label="مدل" required error={errors.model?.message}><input {...register("model")} aria-invalid={!!errors.model} /></Field>
      <Field label="سال ساخت" required error={errors.modelYear?.message}><input type="number" {...register("modelYear", { valueAsNumber: true })} aria-invalid={!!errors.modelYear} /></Field>
      <Field label="رنگ بدنه"><input {...register("exteriorColor")} /></Field>
      <Field label="یادداشت" error={errors.notes?.message}><textarea rows={4} {...register("notes")} aria-invalid={!!errors.notes} /></Field>
    </div>
    <div className="form-actions"><button className="primary-button" disabled={isSubmitting}>{isSubmitting ? "در حال ثبت…" : "ثبت خودرو"}</button><button type="button" className="secondary-button" onClick={() => router.push("/vehicles")}>انصراف</button></div>
  </form>;
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: React.ReactNode }) {
  return <label className="form-field"><span>{label}{required && <span className="required-mark" aria-label="الزامی"> *</span>}</span>{children}{error && <small className="field-error">{error === "Invalid input" ? "مقدار واردشده معتبر نیست." : error}</small>}</label>;
}
