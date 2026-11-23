"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { JalaliDateTimePicker } from "@/components/jalali-date-time-picker";

type Payload = Record<string, unknown>;
const reports = [
  ["overview", "نمای کلی"], ["shipments", "پرونده‌های حمل"], ["delays", "تأخیرها"], ["stages", "تحلیل مراحل"], ["sea", "گزارش دریایی"], ["land", "گزارش زمینی"], ["clearance", "گزارش ترخیص"],
] as const;
const persianNumber = (value: unknown) => typeof value === "number"??????? ?????"fa-IR"??????? ?????"—");
const jalaliDate = (value: unknown) => { const date = new Date(String(value)); return Number.isNaN(date.valueOf()) ? "ثبت نشده" : new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeZone: "Asia/Tehran", calendar: "persian" }).format(date); };
const statusLabels: Record<string, string> = { RECEIVED_IN_DUBAI: "تحویل در دبی", LOADED_ON_VESSEL: "بارگیری روی کشتی", AT_SEA: "در مسیر دریایی", UNLOADED_AT_LENGEH: "تخلیه در بندر لنگه", WAITING_FOR_CARRIER: "در انتظار حمل", IN_TRANSIT_TO_DESTINATION: "در مسیر مقصد", ARRIVED_BEHIND_FENCE: "رسیده پشت گمرک", IN_CLEARANCE: "در حال ترخیص", CLEARED: "ترخیص‌شده" };

export function ReportBrowser({ initialOverview }: { initialOverview?: Payload }) {
  const [report, setReport] = useState<(typeof reports)[number][0]>("overview");
  const [windowDays, setWindowDays] = useState(30);
  const [filters, setFilters] = useState({ from: "", to: "", status: "", lifecycle: "", destination: "", customerId: "", carrierId: "", voyageId: "" });
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [stageCursor, setStageCursor] = useState<string | null>(null);
  const [payload, setPayload] = useState<Payload | null>(initialOverview ?? null);
  const [loading, setLoading] = useState(!initialOverview);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (report === "overview" && initialOverview && page === 1 && Object.values(filters).every(value => !value)) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ report, windowDays: String(windowDays), page: String(page), pageSize: "25", ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)), ...(report === "overview"??????? ?????"stages" && stageCursor ? { stageCursor } : {}) });
    const timer = window.setTimeout(() => {
      setLoading(true); setError(null);
      void fetch(`/api/reports?${params}`, { signal: controller.signal }).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? "بارگذاری گزارش انجام نشد.");
      return body.data as Payload;
      }).then(setPayload).catch(reason => { if (reason.name !== "AbortError"???????? ????? ????? ???."بارگذاری گزارش انجام نشد."); }).finally(() => setLoading(false));
    }, 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [report, windowDays, page, stageCursor, refreshKey, initialOverview, filters]);

  const updateFilter = (key: keyof typeof filters, value: string) => {
    setFilters(current => ({ ...current, [key]: value }));
    setPage(1); setStageCursor(null);
  };

  const metrics = payload?.metrics as Record<string, unknown> | undefined;
  const distribution = (payload?.distribution as Array<{ status: string; caseCount: number; percentage: number }> | undefined) ?? [];
  const items = (payload?.items as Array<Record<string, unknown>> | undefined) ?? [];
  const pagination = payload?.pagination as { page?: number; pageSize?: number; total?: number; totalPages?: number; hasMore: boolean; nextPage?: number | null; nextCursor?: string | null } | undefined;
  const overdue = (payload?.overdue as Array<Record<string, unknown>> | undefined) ?? [];
  const summaries = (payload?.summaries as Array<Record<string, unknown>> | undefined) ?? [];

  const exportQuery = new URLSearchParams({ report, windowDays: String(windowDays), ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) });
  return <section className="report-browser mx-auto w-full max-w-7xl gap-5 p-4 sm:p-6 lg:gap-6 lg:p-8" dir="rtl">
    {report !== "overview" && <div className="report-export-actions"><a className="secondary-button"??????? ?????"secondary-button" href={`/api/reports/export?format=xlsx&${exportQuery}`}>Ø®Ø±ÙˆØ¬ÛŒ Excel</a></div>}
    <header className="page-heading flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end"><div><p className="eyebrow">Ú¯Ø²Ø§Ø±Ø´â€ŒÙ‡Ø§ÛŒ Ø¹Ù…Ù„ÛŒØ§ØªÛŒ</p><h1>Ø¯Ø§Ø´Ø¨ÙˆØ±Ø¯ Ù…Ø¯ÛŒØ±ÛŒØª</h1><p className="subtitle">Ø¢Ù…Ø§Ø± Ø¬Ø§Ø±ÛŒ Ù¾Ø±ÙˆÙ†Ø¯Ù‡â€ŒÙ‡Ø§ Ùˆ ØªØ­Ù„ÛŒÙ„ Ù…Ø³ÛŒØ± Ø¹Ù…Ù„ÛŒØ§Øª</p></div><Link className="period-button" href="/shipments">ÙÙ‡Ø±Ø³Øª Ù¾Ø±ÙˆÙ†Ø¯Ù‡â€ŒÙ‡Ø§</Link></header>
    <nav className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-2" aria-label="گزارش‌ها"??????? ?????"bg-indigo-50 text-indigo-700":"text-slate-600 hover:bg-slate-50"??????? ?????"page" : undefined} aria-pressed={report === value} onClick={() => { setReport(value); setPage(1); setStageCursor(null); }}>{label}</button>)}</nav>
    {report === "overview"??????? ?????"dashboard-guidance">Ù†Ù…Ø§ÛŒ ÙˆØ¶Ø¹ÛŒØª ÙØ¹Ù„ÛŒ Ø¹Ù…Ù„ÛŒØ§Øª Â· Ø¨Ø±Ø§ÛŒ Ø´Ù…Ø§Ø±Ø´â€ŒÙ‡Ø§ÛŒ Ø§ÛŒÙ† ØµÙØ­Ù‡ Ø¨Ø§Ø²Ù‡ Ø²Ù…Ø§Ù†ÛŒ Ø§Ø¹Ù…Ø§Ù„ Ù†Ù…ÛŒâ€ŒØ´ÙˆØ¯.</p> : <fieldset className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4"><legend>ÙÛŒÙ„ØªØ±Ù‡Ø§ÛŒ Ú¯Ø²Ø§Ø±Ø´</legend>
      <label>??????? ?????<JalaliDateTimePicker value={filters.from} onChange={value => updateFilter("from", value)} /></label>
      <label>??????? ?????<JalaliDateTimePicker value={filters.to} onChange={value => updateFilter("to", value)} /></label>
      <label>ÙˆØ¶Ø¹ÛŒØª ÙØ¹Ù„ÛŒ<select value={filters.status} onChange={event => updateFilter("status", event.target.value)}><option value="">Ù‡Ù…Ù‡ ÙˆØ¶Ø¹ÛŒØªâ€ŒÙ‡Ø§</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Ú†Ø±Ø®Ù‡ Ù¾Ø±ÙˆÙ†Ø¯Ù‡<select value={filters.lifecycle} onChange={event => updateFilter("lifecycle", event.target.value)}><option value="">Ù‡Ù…Ù‡ Ù¾Ø±ÙˆÙ†Ø¯Ù‡â€ŒÙ‡Ø§</option><option value="OPEN">Ø¨Ø§Ø²</option><option value="CLOSED">Ø¨Ø³ØªÙ‡</option></select></label>
      <label>Ù…Ù‚ØµØ¯<input value={filters.destination} onChange={event => updateFilter("destination", event.target.value)} /></label>
      <label>Ø´Ù†Ø§Ø³Ù‡ Ù…Ø´ØªØ±ÛŒ<input value={filters.customerId} onChange={event => updateFilter("customerId", event.target.value)} /></label>
      <label>Ø´Ù†Ø§Ø³Ù‡ Ø­Ø§Ù…Ù„<input value={filters.carrierId} onChange={event => updateFilter("carrierId", event.target.value)} /></label>
      <label>Ø´Ù†Ø§Ø³Ù‡ Ø³ÙØ± Ø¯Ø±ÛŒØ§ÛŒÛŒ<input value={filters.voyageId} onChange={event => updateFilter("voyageId", event.target.value)} /></label>
    </fieldset>}
    {report === "stages" && <label className="report-window">Ø¨Ø§Ø²Ù‡ ØªØ­Ù„ÛŒÙ„
      <select value={windowDays} onChange={event => { setWindowDays(Number(event.target.value)); setPage(1); setStageCursor(null); }}><option value={30}>Û³Û° Ø±ÙˆØ²</option><option value={90}>Û¹Û° Ø±ÙˆØ²</option><option value={180}>Û±Û¸Û° Ø±ÙˆØ²</option><option value={365}>Û³Û¶Ûµ Ø±ÙˆØ²</option></select>
    </label>}
    {loading && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5" role="status" aria-live="polite" aria-busy="true"><span className="sr-only">Ø¯Ø± Ø­Ø§Ù„ Ø¯Ø±ÛŒØ§ÙØª Ø§Ø·Ù„Ø§Ø¹Ø§Øª Ú¯Ø²Ø§Ø±Ø´â€¦</span>{[0,1,2,3,4].map(key=><div key={key} className="h-28 animate-pulse rounded-xl bg-slate-200" />)}</div>}
    {!loading && error && <div className="report-state report-error" role="alert"><p>{error}</p><button onClick={() => setRefreshKey(value => value + 1)}>ØªÙ„Ø§Ø´ Ø¯ÙˆØ¨Ø§Ø±Ù‡</button></div>}
    {!loading && !error && report === "overview" && <>
      <div className="report-metrics grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"??????? ?????"text-xs font-medium leading-5 text-slate-600 sm:text-sm">{label}</span><strong className="text-2xl font-bold tabular-nums text-slate-950 sm:text-3xl">{persianNumber(value)}</strong><small className="text-xs text-slate-500">??????? ?????</small></article>)}</div>
      <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"??????? ?????"distribution-list">{distribution.map(item => <div className="distribution-row"??????? ?????"distribution-track" aria-hidden="true"><span style={{ width: `${item.percentage}%` }} /></div><strong>{persianNumber(item.caseCount)} Ù¾Ø±ÙˆÙ†Ø¯Ù‡</strong><small>{persianNumber(Math.round(item.percentage))}Ùª</small></div>)}</div> : <p className="report-empty">Ù¾Ø±ÙˆÙ†Ø¯Ù‡ Ø¨Ø§Ø²ÛŒ Ø¨Ø±Ø§ÛŒ Ù†Ù…Ø§ÛŒØ´ ÙˆØ¬ÙˆØ¯ Ù†Ø¯Ø§Ø±Ø¯.</p>}</section>
      <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"??????? ?????"report-list"??????? ?????"report-empty">Ù…ÙˆØ±Ø¯ÛŒ Ø¨Ø±Ø§ÛŒ Ù¾ÛŒÚ¯ÛŒØ±ÛŒ ÙˆØ¬ÙˆØ¯ Ù†Ø¯Ø§Ø±Ø¯.</p>}<p className="report-note">??????? ?????</p>
        {(payload?.overduePagination as { nextCursor?: string | null; hasMore?: boolean } | undefined)?.hasMore && <button className="secondary-button" onClick={() => {
          const cursor = (payload?.overduePagination as { nextCursor?: string | null }).nextCursor;
          if (!cursor) return;
          const params = new URLSearchParams({ report: "overview", pageSize: "25", cursor, ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) });
          setLoading(true); fetch(`/api/reports?${params}`).then(response => response.json()).then(body => setPayload(current => current ? ({ ...body.data, overdue: [...((current.overdue as unknown[]) ?? []), ...((body.data.overdue as unknown[]) ?? [])] }) : body.data)).catch(() => setError("بارگذاری گزارش انجام نشد.")).finally(() => setLoading(false));
        }}>Ù…ÙˆØ§Ø±Ø¯ Ø¨Ø¹Ø¯ÛŒ</button>}
      </section>
    </>}
    {!loading && !error && report === "stages" && <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"??????? ?????"w-full overflow-x-auto rounded-xl border border-slate-200"><table className="w-full border-collapse text-right text-sm"><thead><tr><th className="bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-600">Ù…Ø±Ø­Ù„Ù‡</th><th className="bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-600">Ù†Ù…ÙˆÙ†Ù‡</th><th className="bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-600">ØªØ¹Ø¯Ø§Ø¯ Ù…Ø¹ØªØ¨Ø±</th><th className="bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-600">Ù…ÛŒØ§Ù†Ú¯ÛŒÙ†</th><th className="bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-600">Ù…ÛŒØ§Ù†Ù‡</th></tr></thead><tbody>{summaries.map((item, index) => <tr key={`${item.status}-${item.kind}-${index}`}><td className="border-b border-slate-100 px-4 py-3 text-slate-700"??????? ?????"border-b border-slate-100 px-4 py-3 text-slate-700"??????? ?????"border-b border-slate-100 px-4 py-3 text-slate-700">{persianNumber(item.sampleCount)}</td><td className="border-b border-slate-100 px-4 py-3 text-slate-700"??????? ?????"border-b border-slate-100 px-4 py-3 text-slate-700"??????? ?????"report-empty">Ø¯Ø§Ø¯Ù‡ Ù…Ø¹ØªØ¨Ø±ÛŒ Ø¯Ø± Ø§ÛŒÙ† Ø¨Ø§Ø²Ù‡ Ø«Ø¨Øª Ù†Ø´Ø¯Ù‡ Ø§Ø³Øª.</p>}<p className="report-note">ÙÙ‚Ø· Ú¯Ø°Ø§Ø±Ù‡Ø§ÛŒ Ù…Ø¹ØªØ¨Ø± Ø«Ø¨Øªâ€ŒØ´Ø¯Ù‡ Ù…Ø­Ø§Ø³Ø¨Ù‡ Ù…ÛŒâ€ŒØ´ÙˆÙ†Ø¯Ø› Ø­Ø¯Ø§Ù‚Ù„ Ù¾Ù†Ø¬ Ù†Ù…ÙˆÙ†Ù‡ Ø¨Ø±Ø§ÛŒ Ø¢Ù…Ø§Ø± Ù„Ø§Ø²Ù… Ø§Ø³Øª.</p></section>}
    {!loading && !error && ["shipments", "delays", "sea", "land", "clearance"].includes(report) && <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"??????? ?????"report-list">{items.map((item, index) => <article key={`${String(item.shipmentCaseId ?? item.id ?? index)}-${String(item.type ?? index)}`}>
      {report === "shipments" && <><Link href={`/shipments/${item.id}`}>Ù¾Ø±ÙˆÙ†Ø¯Ù‡ {String(item.id)}</Link><span>{String((item.vehicle as Record<string, unknown>??????? ?????</span><small>??????? ?????</small></>}
      {report === "delays" && <><Link href={`/shipments/${item.shipmentCaseId}`}>Ù¾Ø±ÙˆÙ†Ø¯Ù‡ {String(item.shipmentCaseId)}</Link><span>??????? ?????</span>??????? ?????<small>Ø¢Ø³ØªØ§Ù†Ù‡: {persianNumber(item.thresholdDays)} Ø±ÙˆØ²</small> : null}</>}
      {report === "sea" && <><strong>{String(item.identifier)}</strong><span>{String(item.vesselName)}</span><span>Ø³ÙØ±Ù‡Ø§ÛŒ ÙØ¹Ø§Ù„: {persianNumber((item._count as Record<string, unknown>??????? ?????</span><small>{String(item.destinationPort)}</small></>}
      {report === "land" && <><strong>{String((item.carrier as Record<string, unknown>??????? ?????</strong><span>{String((item.carrier as Record<string, unknown>??????? ?????</span><span>{String((item.carrier as Record<string, unknown>??????? ?????</span><small>{String(item.origin)} â† {String(item.destination)}</small></>}
      {report === "clearance" && <><Link href={`/shipments/${item.id}`}>Ù¾Ø±ÙˆÙ†Ø¯Ù‡ {String(item.id)}</Link><span>??????? ?????</span><small>??????? ?????</small></>}
    </article>)}</div> : <p className="report-empty">Ø¯Ø§Ø¯Ù‡â€ŒØ§ÛŒ Ø¨Ø±Ø§ÛŒ Ù†Ù…Ø§ÛŒØ´ ÙˆØ¬ÙˆØ¯ Ù†Ø¯Ø§Ø±Ø¯.</p>}</section>}
    {!loading && !error && report === "stages"??????? ?????"flex flex-wrap items-center justify-center gap-3"><button onClick={() => { if (pagination.nextCursor) { setStageCursor(pagination.nextCursor); setPage(value => value + 1); } }}>ØµÙØ­Ù‡ Ø¨Ø¹Ø¯</button></div>}
    {!loading && !error && report !== "stages"??????? ?????"flex flex-wrap items-center justify-center gap-3"><button disabled={page <= 1} onClick={() => setPage(value => value - 1)}>ØµÙØ­Ù‡ Ù‚Ø¨Ù„</button><span>ØµÙØ­Ù‡ {persianNumber(page)} Ø§Ø² {persianNumber(pagination.totalPages)}</span><button disabled={!pagination.hasMore} onClick={() => setPage(pagination.nextPage ?? page + 1)}>ØµÙØ­Ù‡ Ø¨Ø¹Ø¯</button></div>}
    {!loading && !error && !payload && <p className="report-empty">Ø§Ø·Ù„Ø§Ø¹Ø§ØªÛŒ Ø¨Ø±Ø§ÛŒ Ù†Ù…Ø§ÛŒØ´ ÙˆØ¬ÙˆØ¯ Ù†Ø¯Ø§Ø±Ø¯.</p>}
  </section>;
}
