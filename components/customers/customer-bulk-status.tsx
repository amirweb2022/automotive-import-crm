"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { shipmentStatusLabels } from "@/lib/transport/presentation";
import { shipmentStatusSequence } from "@/lib/transport/status-transition";

export type CustomerStatusVehicle = {
  id: string;
  identifier: string;
  vin: string;
  manufacturer: string | null;
  model: string | null;
  caseIdentifier: string | null;
  status: string | null;
  eligible: boolean;
  relationshipEnded?: boolean;
  vesselName?: string | null;
  partNumber?: string | null;
  clearanceSummary?: string | null;
};

export function CustomerBulkStatus({ customerId, vehicles }: { customerId: string; vehicles: CustomerStatusVehicle[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [status, setStatus] = useState<string>("LOADED_ON_VESSEL");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const eligibleIds = vehicles.filter((vehicle) => vehicle.eligible).map((vehicle) => vehicle.id);

  function toggle(vehicleId: string) {
    setResult("");
    setSelected((current) => current.includes(vehicleId) ? current.filter((id) => id !== vehicleId) : [...current, vehicleId]);
  }

  async function submit() {
    if (!selected.length || busy) return;
    setBusy(true);
    setResult("");
    let serverMessage = "";
    try {
      const response = await fetch(`/api/customers/${customerId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicleIds: selected, status }),
      });
      const body = await response.json();
      if (!response.ok) {
        serverMessage = body.error?.message ?? "به‌روزرسانی وضعیت انجام نشد.";
        throw new Error(serverMessage);
      }
      const updated = body.data.updated.length;
      const unchanged = body.data.unchanged.length;
      setSelected([]);
      setResult(`وضعیت ${updated.toLocaleString("fa-IR")} خودرو به‌روزرسانی شد${unchanged ? `؛ ${unchanged.toLocaleString("fa-IR")} خودرو از قبل همین وضعیت را داشت` : ""}.`);
      router.refresh();
    } catch {
      setResult(serverMessage || "ارتباط با سرور برقرار نشد. دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="خودروهای مرتبط" className="mt-4" dir="rtl">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="me-auto text-sm font-medium text-slate-700" aria-live="polite">{selected.length.toLocaleString("fa-IR")} خودروی انتخاب‌شده</span>
        <button type="button" onClick={() => { setSelected(eligibleIds); setResult(""); }} disabled={busy || eligibleIds.length === 0} className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">انتخاب همه</button>
        <button type="button" onClick={() => { setSelected([]); setResult(""); }} disabled={busy || selected.length === 0} className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">لغو انتخاب</button>
        <label className="text-sm">تغییر وضعیت خودروهای انتخاب‌شده
          <select aria-label="تغییر وضعیت خودروهای انتخاب‌شده" className="ms-2 min-h-10 rounded-lg border border-slate-300 bg-white px-2" value={status} onChange={(event) => setStatus(event.target.value)} disabled={busy}>
            {shipmentStatusSequence.map((option) => <option key={option} value={option}>{shipmentStatusLabels[option]}</option>)}
          </select>
        </label>
        <button type="button" disabled={busy || selected.length === 0} onClick={() => void submit()} className="min-h-10 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50">{busy ? "در حال ثبت…" : "ثبت وضعیت خودروهای انتخاب‌شده"}</button>
        {result && <span role="status" className="w-full text-sm text-slate-700">{result}</span>}
      </div>
      {vehicles.length === 0 ? <p className="rounded-lg border border-slate-200 p-4 text-sm text-slate-500">خودروی مرتبطی ثبت نشده است.</p> : (
        <div className="grid gap-3">
          {vehicles.map((vehicle) => {
            const isSelected = selected.includes(vehicle.id);
            const title = `${vehicle.identifier} · ${vehicle.manufacturer ?? ""} ${vehicle.model ?? ""}`;
            return (
              <article key={vehicle.id} role="checkbox" aria-checked={isSelected} aria-disabled={!vehicle.eligible} aria-label={title} tabIndex={vehicle.eligible ? 0 : -1}
                onClick={() => vehicle.eligible && toggle(vehicle.id)}
                onKeyDown={(event) => { if (vehicle.eligible && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); toggle(vehicle.id); } }}
                className={`relative flex flex-col justify-between gap-3 rounded-lg border p-4 transition duration-150 ease-out sm:flex-row sm:items-center ${vehicle.eligible ? "cursor-pointer active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600" : "cursor-not-allowed opacity-70"} ${isSelected ? "border-indigo-600 bg-indigo-50 ring-1 ring-indigo-300" : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"}`}>
                <span aria-hidden="true" className={`absolute start-3 top-3 flex size-6 items-center justify-center rounded-full border text-sm font-bold ${isSelected ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white text-transparent"}`}>✓</span>
                <div className="grid justify-items-start gap-2 pe-8">
                  <Link href={`/vehicles/${vehicle.id}`} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()} className="font-semibold text-indigo-700 hover:underline">{vehicle.identifier} · {vehicle.manufacturer} {vehicle.model}</Link>
                  <code className="rounded bg-slate-50 px-2 py-1 text-xs text-slate-700" dir="ltr">{vehicle.vin || "ثبت نشده"}</code>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full border px-2 py-1 text-xs font-semibold ${vehicle.relationshipEnded ? "border-slate-200 bg-slate-100 text-slate-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{vehicle.relationshipEnded ? "ارتباط پیشین" : "ارتباط فعلی"}</span>
                  {vehicle.caseIdentifier && <span className="rounded-full border border-slate-200 px-2 py-1 text-xs text-slate-700"><bdi>{vehicle.caseIdentifier}</bdi> · {shipmentStatusLabels[vehicle.status as keyof typeof shipmentStatusLabels] ?? vehicle.status}{vehicle.clearanceSummary && ` · ${vehicle.clearanceSummary}`}</span>}
                  {vehicle.caseIdentifier && <span className="text-sm text-slate-600">نام کشتی: {vehicle.vesselName ?? "تعیین نشده"} · پارت: {vehicle.partNumber ? `پارت ${BigInt(vehicle.partNumber).toLocaleString("fa-IR")}` : "تعیین نشده"}</span>}
                  {!vehicle.eligible && !vehicle.relationshipEnded && <span className="text-xs text-slate-500">پرونده باز ندارد و قابل انتخاب نیست</span>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
