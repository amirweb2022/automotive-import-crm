"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { userFacingError } from "@/lib/http/error-message";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Toast } from "@/components/ui/toast";
import { formatManufacturingYear } from "@/lib/vehicles/presentation";

type Row = { excelRowNumber: number; chassisSuffix: string | null; vehicle: Record<string, unknown> | null; classification: string; outcome?: string; errors: unknown };
type Preview = { batchId: string; rows: Row[]; totalRows: number; validRows: number; invalidRows: number };
const labels: Record<string, string> = { VALID: "معتبر", INVALID: "نامعتبر" };

export function VehicleImport() {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [filter, setFilter] = useState("ALL");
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
      if (!response.ok) throw new Error(result.error?.message);
      setPreview(result.data); setConfirmed(false);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "بارگذاری ناموفق بود."); }
    finally { setBusy(false); }
  }

  async function confirm() {
    if (!preview || confirmed || !window.confirm(`ورود ${preview.validRows} خودروی معتبر تأیید شود؟`)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/vehicles/import/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ batchId: preview.batchId }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message);
      if (result.data.processing) { setReceipt("این پرونده در حال پردازش است. وضعیت را پس از چند دقیقه بازبینی کنید."); return; }
      const detailResponse = await fetch(`/api/vehicles/import/history/${preview.batchId}`);
      const detail = await detailResponse.json();
      if (detailResponse.ok) {
        const rows: Row[] = detail.data.rows.map((row: Record<string, unknown>) => ({ excelRowNumber: row.excelRowNumber as number, chassisSuffix: row.chassisSuffix as string | null, vehicle: row.vehicleData as Record<string, unknown> | null, classification: row.classification as string, outcome: row.outcome as string, errors: row.errors }));
        setPreview({ ...preview, rows, validRows: rows.filter(row => row.classification === "VALID" && (!row.outcome || row.outcome === "PENDING")).length, invalidRows: rows.filter(row => row.classification === "INVALID" || row.outcome === "REJECTED").length });
      }
      setConfirmed(true); setHistoryVersion(value => value + 1); setReceipt(`ورود نهایی: ${result.data.imported} خودرو وارد شد و ${result.data.rejected} ردیف رد شد.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "ورود ناموفق بود."); }
    finally { setBusy(false); }
  }

  return <section className="grid min-w-0 gap-4" dir="rtl">
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="grid content-start gap-3"><div><p className="text-xs font-bold text-indigo-700">گام ۱</p><h2 className="mt-1 text-base font-bold text-slate-900">دریافت الگوی اکسل</h2><p className="mt-1 text-sm leading-6 text-slate-500">فایل نمونه را دریافت و اطلاعات را مطابق ستون‌های آن آماده کنید.</p></div><Link prefetch={false} className="inline-flex min-h-11 w-fit items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100" href="/api/vehicles/import/template">دانلود فایل الگو</Link></Card>
      <Card className="grid content-start gap-3"><div><p className="text-xs font-bold text-indigo-700">گام ۲</p><h2 className="mt-1 text-base font-bold text-slate-900">بارگذاری و بازبینی</h2><p className="mt-1 text-sm leading-6 text-slate-500">فایل XLSX را انتخاب کنید تا ردیف‌ها بررسی شوند.</p></div><form className="grid gap-3" onSubmit={upload}><label className="grid gap-1.5 text-sm font-semibold text-slate-700" htmlFor="vehicle-import-file">فایل XLSX<Input id="vehicle-import-file" type="file" name="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required className="h-auto min-h-11 file:me-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-indigo-700" /></label><Button type="submit" disabled={busy}>{busy ? "در حال پردازش…" : "نمایش پیش‌نمایش"}</Button></form></Card>
    </div>
    {error && <Toast tone="error">{error}</Toast>}{receipt && <Toast>{receipt}</Toast>}
    {preview && <Card className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold text-indigo-700">گام ۳</p><h2 className="mt-1 text-base font-bold text-slate-900">پیش‌نمایش فایل</h2></div><dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">{[["کل ردیف‌ها", preview.totalRows], ["معتبر", preview.validRows], ["نامعتبر", preview.invalidRows]].map(([label, value]) => <div className="rounded-xl bg-slate-50 px-3 py-2" key={String(label)}><dt className="text-[11px] text-slate-500">{label}</dt><dd className="mt-1 text-sm font-bold tabular-nums text-slate-900">{Number(value).toLocaleString("fa-IR")}</dd></div>)}</dl></div>
      <label className="grid max-w-xs gap-1.5 text-xs font-semibold text-slate-700" htmlFor="import-filter">فیلتر ردیف‌ها<Select id="import-filter" value={filter} onChange={event => setFilter(event.target.value)}><option value="ALL">همه</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></label>
      <Table><TableHeader><TableRow><TableHead>ردیف اکسل</TableHead><TableHead>شش رقم شماره شاسی</TableHead><TableHead>سازنده</TableHead><TableHead>مدل</TableHead><TableHead>سال</TableHead><TableHead>رنگ</TableHead><TableHead>وضعیت و خطاها</TableHead></TableRow></TableHeader><TableBody>{preview.rows.filter(row => filter === "ALL" || row.classification === filter).map(row => <TableRow key={row.excelRowNumber}><TableCell>{row.excelRowNumber.toLocaleString("fa-IR")}</TableCell><TableCell dir="ltr" className="font-mono text-xs">{row.chassisSuffix ?? "—"}</TableCell><TableCell>{String(row.vehicle?.manufacturer ?? "—")}</TableCell><TableCell>{String(row.vehicle?.model ?? "—")}</TableCell><TableCell dir="ltr">{formatManufacturingYear(typeof row.vehicle?.modelYear === "number" ? row.vehicle.modelYear : null)}</TableCell><TableCell>{String(row.vehicle?.exteriorColor ?? "—")}</TableCell><TableCell><div className="grid justify-items-start gap-1"><StatusBadge tone={row.outcome === "IMPORTED" ? "active" : row.outcome === "REJECTED" ? "failed" : undefined}>{row.outcome === "IMPORTED" ? "ثبت شد" : row.outcome === "REJECTED" ? "رد شد" : labels[row.classification]}</StatusBadge>{formatErrors(row.errors) && <span className="max-w-xs whitespace-normal text-xs leading-5 text-rose-700">{formatErrors(row.errors)}</span>}</div></TableCell></TableRow>)}</TableBody></Table>
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">ردیف‌های معتبر آماده ورود: <strong className="text-slate-900">{preview.validRows.toLocaleString("fa-IR")}</strong></p><Button type="button" disabled={busy || confirmed || preview.validRows === 0} onClick={confirm}>{confirmed ? "ورود انجام شد" : `تأیید ورود ${preview.validRows.toLocaleString("fa-IR")} خودرو`}</Button></div>
    </Card>}
    <ImportHistory version={historyVersion} />
  </section>;
}

function formatErrors(errors: unknown) { if (!errors) return ""; if (Array.isArray(errors)) return errors.map(error => typeof error === "object" && error && "message" in error ? String(error.message) : String(error)).join("، "); if (typeof errors === "object") return Object.values(errors).flatMap(value => Array.isArray(value) ? value : [value]).map(String).join("، "); return String(errors); }

function ImportHistory({ version }: { version: number }) {
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  async function load() { setError(""); try { const response = await fetch("/api/vehicles/import/history"); const result = await response.json().catch(() => ({})); if (!response.ok) { setError(userFacingError(result, response.status)); return; } setItems(result.data); setLoaded(true); } catch { setError(userFacingError({}, 0)); } }
  useEffect(() => { if (!version) return; const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [version]);
  return <Card className="grid gap-3"><div><h2 className="text-base font-bold text-slate-900">سوابق ورود گروهی</h2><p className="mt-1 text-sm text-slate-500">نتیجه پردازش دسته‌های تأییدشده را مشاهده کنید.</p></div><Button type="button" variant="secondary" className="w-fit" onClick={() => void load()}>نمایش سوابق</Button>{error && <p role="alert" className="text-sm text-rose-700">{error}</p>}{loaded && (items.length ? <ul className="grid gap-2">{items.map(item => <li className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-3 text-sm" key={String(item.id)}><span className="min-w-0 break-all">{String(item.filename)} · {String(item.createdAt)} · واردشده: {String(item.importedRows)} · ردشده: {String(item.rejectedRows)}</span><a className="font-semibold text-indigo-700 hover:underline" href={`/api/vehicles/import/history/${item.id}`} target="_blank" rel="noreferrer">جزئیات</a></li>)}</ul> : loaded && !error ? <p className="text-sm text-slate-500">سابقه‌ای برای نمایش وجود ندارد.</p> : null)}</Card>;
}
