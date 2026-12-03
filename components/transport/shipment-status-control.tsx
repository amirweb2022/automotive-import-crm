"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, LoaderCircle } from "lucide-react";
import { DropdownMenu, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/toast-provider";
import { shipmentStatusLabels } from "@/lib/transport/presentation";
import { nextShipmentStatus, shipmentStatusSequence } from "@/lib/transport/status-transition";

export function ShipmentStatusControl({ shipmentCaseId, status, lifecycle }: { shipmentCaseId: string; status: string; lifecycle: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const nextStatus = lifecycle === "OPEN" ? nextShipmentStatus(status) : null;
  const selectedLabel = shipmentStatusLabels[status] ?? "وضعیت نامشخص";

  async function changeStatus(target: string, element: HTMLButtonElement) {
    if (!nextStatus || target !== nextStatus || busy) return;
    element.closest("details")?.removeAttribute("open");
    setBusy(true);
    setMessage("");
    setMessageIsError(false);
    try {
      const response = await fetch(`/api/shipment-cases/${encodeURIComponent(shipmentCaseId)}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: target, reason: "تغییر وضعیت دستی" }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error?.message ?? "تغییر وضعیت انجام نشد. دوباره تلاش کنید.");
      const successMessage = "وضعیت پرونده با موفقیت به‌روزرسانی شد.";
      setMessage(successMessage);
      toast.success(successMessage);
      router.refresh();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "تغییر وضعیت انجام نشد. دوباره تلاش کنید.";
      setMessage(errorMessage);
      setMessageIsError(true);
      toast.error(errorMessage);
    } finally {
      setBusy(false);
    }
  }

  return <div className="grid justify-items-start gap-2">
    <label className="grid gap-2 text-sm font-semibold text-slate-700">
      وضعیت پرونده
      <DropdownMenu trigger={<span className="flex min-h-11 min-w-64 items-center gap-3 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800"><span className="flex-1 text-start">{selectedLabel}</span>{busy ? <LoaderCircle aria-hidden="true" className="animate-spin" size={16}/> : <ChevronDown aria-hidden="true" size={16}/>}</span>}>
        {shipmentStatusSequence.map(option => {
          const enabled = option === nextStatus && !busy;
          return <DropdownMenuItem key={option} disabled={!enabled} aria-pressed={option === status} onClick={event => void changeStatus(option, event.currentTarget)}>
            <span className="flex items-center gap-2"><span className="flex-1">{shipmentStatusLabels[option]}</span>{option === status && <span className="text-xs font-semibold text-indigo-700">وضعیت فعلی</span>}</span>
          </DropdownMenuItem>;
        })}
      </DropdownMenu>
    </label>
    {busy && <p role="status" className="text-sm text-slate-600">در حال ثبت تغییر وضعیت…</p>}
    {message && <p role={messageIsError ? "alert" : "status"} className={`text-sm ${messageIsError ? "text-rose-700" : "text-emerald-700"}`}>{message}</p>}
  </div>;
}
