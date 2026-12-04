"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { readJsonResponse } from "@/lib/http/response-json";

type StatusResponse = { data?: { changed: number; skipped: string[] }; error?: { message?: string } };

export function VesselStatusControl({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const next: Record<string, string> = { PREPARING: "LOADED_ON_VESSEL", LOADED_ON_VESSEL: "AT_SEA", AT_SEA: "ARRIVED_AT_BANDAR_LENGEH" };
  const labels: Record<string, string> = { LOADED_ON_VESSEL: "تأیید بارگیری", AT_SEA: "ثبت حرکت شناور", ARRIVED_AT_BANDAR_LENGEH: "ثبت ورود به بندر لنگه" };
  const target = next[status];
  if (!target) return <span className="text-sm text-slate-500">شناور به بندر لنگه رسیده است</span>;

  async function submit() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/vessel-shipments/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: target }),
      });
      const body = await readJsonResponse<StatusResponse>(response);
      if (!response.ok) {
        setMessage(body?.error?.message ?? "ثبت وضعیت انجام نشد. لطفاً دوباره تلاش کنید.");
        return;
      }
      if (!body?.data) {
        setMessage("پاسخ سرور معتبر نیست. لطفاً وضعیت را تازه‌سازی کنید.");
        return;
      }
      setMessage(`تغییر یافت: ${body.data.changed}، نیازمند بررسی: ${body.data.skipped.length}`);
      router.refresh();
    } catch {
      setMessage("ارتباط با سرور برقرار نشد. لطفاً اتصال را بررسی و دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid justify-items-start gap-1">
      <button type="button" disabled={busy} aria-busy={busy} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-50" onClick={submit}>
        {busy && <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
        {busy ? "در حال ثبت…" : labels[target]}
      </button>
      {message && <span role="status" aria-live="polite" className="text-xs">{message}</span>}
    </div>
  );
}
