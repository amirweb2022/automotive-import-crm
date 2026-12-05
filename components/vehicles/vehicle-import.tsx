"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Toast } from "@/components/ui/toast";

const headers = ["\u0631\u062f\u06cc\u0641", "\u0646\u0627\u0645 \u062e\u0648\u062f\u0631\u0648", "\u0634\u0645\u0627\u0631\u0647 \u0634\u0627\u0633\u06cc", "\u0634\u0645\u0627\u0631\u0647 \u062a\u0644\u0641\u0646", "\u0646\u0627\u0645 \u0645\u0634\u062a\u0631\u06cc", "\u0633\u0627\u0644 \u0633\u0627\u062e\u062a", "\u0631\u0646\u06af", "\u062a\u0627\u0631\u06cc\u062e \u0648\u0631\u0648\u062f \u0628\u0647 \u0628\u0646\u062f\u0631 (\u0634\u0645\u0633\u06cc)", "\u0647\u0632\u06cc\u0646\u0647 \u0631\u06cc\u06a9\u0627\u0648\u0631\u06cc", "\u0645\u0642\u0635\u062f", "\u0647\u0632\u06cc\u0646\u0647 \u062d\u0645\u0644"];
type ImportRow = { id?: string; excelRowNumber: number; classification: string; outcome?: string; errors?: unknown; importData?: { sourceValues?: unknown[] } | null };
type Preview = { batchId: string; vesselName: string; partNumber: string | null; rows: ImportRow[]; totalRows: number; validRows: number; skippedRows: number; invalidRows: number };

export function VehicleImport() {
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setReceipt(""); setBusy(true);
    try {
      const response = await fetch("/api/vehicles/import/preview", { method: "POST", body: new FormData(event.currentTarget) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "بارگذاری فایل انجام نشد.");
      setPreview(result.data); setConfirmed(false);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "بارگذاری فایل انجام نشد."); }
    finally { setBusy(false); }
  }

  async function confirm() {
    if (!preview || confirmed || busy) return;
    setBusy(true); setError(""); setReceipt("");
    try {
      const sendConfirmation = async () => {
        let response: Response;
        try { response = await fetch("/api/vehicles/import/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ batchId: preview.batchId }) }); }
        catch { return null; }
        const body = await response.json();
        if (!response.ok && response.status < 500) throw new Error(body.error?.message || "ثبت اطلاعات انجام نشد.");
        return response.ok ? body.data : null;
      };
      let result = await sendConfirmation();
      while (!result || result.processing) {
        await new Promise(resolve => setTimeout(resolve, 800));
        try {
          const response = await fetch(`/api/vehicles/import/status/${preview.batchId}`, { cache: "no-store" });
          if (!response.ok) continue;
          const status = (await response.json()).data;
          if (status.status === "COMPLETED") { result = status; break; }
          if (status.status === "PREVIEWED") result = await sendConfirmation();
        } catch { /* Keep checking while the server recovers or the request is interrupted. */ }
      }
      try {
        const response = await fetch(`/api/vehicles/import/history/${preview.batchId}`, { cache: "no-store" });
        if (response.ok) {
          const saved = (await response.json()).data;
          if (Array.isArray(saved.rows)) setPreview(current => current && ({ ...current, rows: current.rows.map(row => {
            const persisted = saved.rows.find((candidate: { excelRowNumber: number }) => candidate.excelRowNumber === row.excelRowNumber);
            return persisted ? { ...row, classification: persisted.classification, outcome: persisted.outcome, errors: persisted.errors } : row;
          }) }));
        }
      } catch { /* The persisted receipt remains authoritative if row detail is temporarily unavailable. */ }
      setConfirmed(true);
      setReceipt(`واردشده: ${Number(result.imported).toLocaleString("fa-IR")} · تکراریِ ردشده: ${Number(result.skipped ?? 0).toLocaleString("fa-IR")} · ناموفق: ${Number(result.failed ?? result.rejected ?? 0).toLocaleString("fa-IR")}`);
      setHistoryVersion(value => value + 1); router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "ثبت اطلاعات انجام نشد."); }
    finally { setBusy(false); }
  }

  return <section className="grid gap-4" dir="rtl">
    <Card className="grid gap-3">
      <h2 className="font-bold">بارگذاری فایل خودروها</h2>
      <Link prefetch={false} className="w-fit rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-indigo-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200" href="/api/vehicles/import/template">دانلود الگوی فایل</Link>
      <form className="grid gap-3 md:grid-cols-2" onSubmit={upload}>
        <label className="grid gap-1 text-sm font-semibold">نام شناور<Input name="vesselName" required maxLength={160} /></label>
        <label className="grid gap-1 text-sm font-semibold">پارت<Input name="partNumber" dir="ltr" inputMode="numeric" /></label>
        <label className="grid gap-1 text-sm font-semibold">واحد پول هزینه‌ها
          <select name="costCurrency" required defaultValue="" className="min-h-11 rounded-lg border border-slate-300 bg-white px-3">
            <option value="" disabled>واحد پول را انتخاب کنید</option><option value="IRR">ریال ایران (IRR)</option><option value="USD">دلار آمریکا (USD)</option><option value="EUR">یورو (EUR)</option><option value="AED">درهم امارات (AED)</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold md:col-span-2">فایل XLSX<Input name="file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required /></label>
        <Button type="submit" disabled={busy} className="md:col-span-2">{busy ? "در حال بارگذاری…" : "بارگذاری و نمایش پیش‌نمایش"}</Button>
      </form>
    </Card>
    {error && <Toast tone="error">{error}</Toast>}{receipt && <Toast>{receipt}</Toast>}
    {preview && <Card className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">پیش‌نمایش فقط‌خواندنی ({preview.totalRows.toLocaleString("fa-IR")} ردیف)</h2><span className="text-sm text-slate-600">نام کشتی: {preview.vesselName} · پارت: {preview.partNumber ? `پارت ${BigInt(preview.partNumber).toLocaleString("fa-IR")}` : "تعیین نشده"} · معتبر: {preview.validRows.toLocaleString("fa-IR")} · تکراری: {(preview.skippedRows ?? 0).toLocaleString("fa-IR")} · نامعتبر: {preview.invalidRows.toLocaleString("fa-IR")}</span></div>
      <div className="max-w-full overflow-auto rounded-lg border border-slate-200"><table className="min-w-max border-collapse text-sm"><thead><tr>{headers.map(header => <th key={header} className="border-b bg-slate-50 px-3 py-2 text-right font-semibold">{header}</th>)}</tr></thead><tbody>{preview.rows.map(row => <tr key={row.id ?? row.excelRowNumber}>{headers.map((header, index) => <td key={`${row.excelRowNumber}-${index}`} className="border-b px-3 py-2">{String(row.importData?.sourceValues?.[index] ?? "")}</td>)}</tr>)}</tbody></table></div>
      <p className="text-sm text-slate-600">ردیف‌های تکراری به‌طور خودکار نادیده گرفته می‌شوند و فقط شماره شاسی بررسی می‌شود.</p>
      <div className="grid gap-1" aria-label="نتیجه اعتبارسنجی ردیف‌ها">{preview.rows.filter(row => row.classification === "INVALID" || row.classification.startsWith("DUPLICATE")).map(row => <p key={`issue-${row.excelRowNumber}`} className="text-sm text-amber-800">ردیف {row.excelRowNumber}: {row.classification.startsWith("DUPLICATE") ? "شماره شاسی تکراری است و این ردیف وارد نمی‌شود." : formatRowErrors(row.errors)}</p>)}</div>
      {busy && <p role="status" aria-live="polite">در حال ثبت اطلاعات و بررسی وضعیت ذخیره‌سازی…</p>}
      <Button type="button" disabled={busy || confirmed || preview.validRows === 0} onClick={() => void confirm()}>{busy ? "در حال ثبت اطلاعات…" : confirmed ? "ورود انجام شد" : "تأیید و ثبت اطلاعات"}</Button>
    </Card>}
    <ImportHistory version={historyVersion} />
  </section>;
}

function formatRowErrors(errors: unknown) {
  if (Array.isArray(errors)) return errors.map(item => typeof item === "object" && item !== null && "message" in item ? String(item.message) : String(item)).join("، ");
  if (typeof errors === "object" && errors !== null) return Object.values(errors).flatMap(value => Array.isArray(value) ? value : [value]).map(String).join("، ");
  return "اطلاعات ردیف قابل ثبت نیست.";
}

function ImportHistory({ version }: { version: number }) {
  const [batches, setBatches] = useState<Record<string, unknown>[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void fetch("/api/vehicles/import/history").then(async response => {
      const result = await response.json(); if (!response.ok) throw new Error(result.error?.message || "دریافت سوابق انجام نشد.");
      if (active) setBatches(result.data);
    }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "دریافت سوابق انجام نشد."); });
    return () => { active = false; };
  }, [version]);
  return <Card className="grid gap-3"><h2 className="font-bold">سوابق ورود گروهی</h2>{error && <p role="alert" className="text-sm text-rose-700">{error}</p>}{batches.length ? <ul className="grid gap-2">{batches.map(batch => <li key={String(batch.id)} className="flex flex-wrap justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm"><span>{String(batch.filename)} · نام کشتی: {String(batch.vesselName ?? "تعیین نشده")} · پارت: {batch.partNumber ? `پارت ${BigInt(String(batch.partNumber)).toLocaleString("fa-IR")}` : "تعیین نشده"} · واردشده: {Number(batch.importedRows ?? 0).toLocaleString("fa-IR")} · ردشده: {Number(batch.skippedRows ?? 0).toLocaleString("fa-IR")} · ناموفق: {Number(batch.failedRows ?? 0).toLocaleString("fa-IR")}</span><a className="font-semibold text-indigo-700" href={`/api/vehicles/import/history/${batch.id}`} target="_blank" rel="noreferrer">جزئیات</a></li>)}</ul> : !error ? <p className="text-sm text-slate-500">سابقه‌ای برای نمایش وجود ندارد.</p> : null}</Card>;
}
