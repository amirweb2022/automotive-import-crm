"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";

type Payload = Record<string, unknown>;
const reports = [
  ["overview", "نمای کلی"], ["shipments", "پرونده‌های حمل"], ["delays", "تأخیرها"], ["stages", "تحلیل مراحل"], ["sea", "گزارش دریایی"], ["land", "گزارش زمینی"], ["clearance", "گزارش ترخیص"],
] as const;
const persianNumber = (value: unknown) => typeof value === "number" ? new Intl.NumberFormat("fa-IR").format(value) : String(value ?? "—");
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
    if (report === "overview" && initialOverview && page === 1 && Object.values(filters).every(value => !value)) { setPayload(initialOverview); setLoading(false); return; }
    const controller = new AbortController();
    const params = new URLSearchParams({ report, windowDays: String(windowDays), page: String(page), pageSize: "25", ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)), ...(report === "overview" && stageCursor ? { cursor: stageCursor } : {}), ...(report === "stages" && stageCursor ? { stageCursor } : {}) });
    setLoading(true); setError(null);
    fetch(`/api/reports?${params}`, { signal: controller.signal }).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? "بارگذاری گزارش انجام نشد.");
      return body.data as Payload;
    }).then(setPayload).catch(reason => { if (reason.name !== "AbortError") setError(reason.message ?? "بارگذاری گزارش انجام نشد."); }).finally(() => setLoading(false));
    return () => controller.abort();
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
  return <section className="report-browser" dir="rtl">
    <div className="report-export-actions"><a className="secondary-button" href={`/api/reports/export?format=csv&${exportQuery}`}>خروجی CSV</a><a className="secondary-button" href={`/api/reports/export?format=xlsx&${exportQuery}`}>خروجی Excel</a></div>
    <header className="page-heading"><div><p className="eyebrow">گزارش‌های عملیاتی</p><h1>داشبورد مدیریت</h1><p className="subtitle">آمار جاری پرونده‌ها و تحلیل مسیر عملیات</p></div><Link className="period-button" href="/shipments">فهرست پرونده‌ها</Link></header>
    <nav className="report-tabs" aria-label="گزارش‌ها">{reports.map(([value, label]) => <button key={value} className={report === value ? "active" : ""} aria-pressed={report === value} onClick={() => { setReport(value); setPage(1); setStageCursor(null); }}>{label}</button>)}</nav>
    <fieldset className="report-filters"><legend>فیلترهای گزارش</legend>
      <label>از تاریخ و زمان (ISO)<Input dir="ltr" value={filters.from} onChange={event => updateFilter("from", event.target.value)} placeholder="2026-11-01T00:00:00Z" /></label>
      <label>تا تاریخ و زمان (ISO)<Input dir="ltr" value={filters.to} onChange={event => updateFilter("to", event.target.value)} placeholder="2026-12-01T00:00:00Z" /></label>
      <label>وضعیت فعلی<select value={filters.status} onChange={event => updateFilter("status", event.target.value)}><option value="">همه وضعیت‌ها</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>چرخه پرونده<select value={filters.lifecycle} onChange={event => updateFilter("lifecycle", event.target.value)}><option value="">همه پرونده‌ها</option><option value="OPEN">باز</option><option value="CLOSED">بسته</option></select></label>
      <label>مقصد<Input value={filters.destination} onChange={event => updateFilter("destination", event.target.value)} /></label>
      <label>شناسه مشتری<Input dir="ltr" value={filters.customerId} onChange={event => updateFilter("customerId", event.target.value)} /></label>
      <label>شناسه حامل<Input dir="ltr" value={filters.carrierId} onChange={event => updateFilter("carrierId", event.target.value)} /></label>
      <label>شناسه سفر دریایی<Input dir="ltr" value={filters.voyageId} onChange={event => updateFilter("voyageId", event.target.value)} /></label>
    </fieldset>
    {report === "stages" && <label className="report-window">بازه تحلیل
      <select value={windowDays} onChange={event => { setWindowDays(Number(event.target.value)); setPage(1); setStageCursor(null); }}><option value={30}>۳۰ روز</option><option value={90}>۹۰ روز</option><option value={180}>۱۸۰ روز</option><option value={365}>۳۶۵ روز</option></select>
    </label>}
    {loading && <div className="report-state" role="status" aria-live="polite">در حال دریافت اطلاعات گزارش…</div>}
    {!loading && error && <div className="report-state report-error" role="alert"><p>{error}</p><button onClick={() => setRefreshKey(value => value + 1)}>تلاش دوباره</button></div>}
    {!loading && !error && report === "overview" && <>
      <div className="report-metrics">{[["خودروهای ثبت‌شده", metrics?.vehicleCount], ["کل پرونده‌ها", metrics?.caseCount], ["پرونده‌های باز", metrics?.openCaseCount], ["پرونده‌های بسته", metrics?.closedCaseCount], ["بسته‌شده در ۳۰ روز", metrics?.recentlyClosedCaseCount]].map(([label, value]) => <article className="report-metric" key={String(label)}><span>{String(label)}</span><strong>{persianNumber(value)}</strong><small>واحد: {String(label).includes("خودرو") ? "خودرو" : "پرونده"}</small></article>)}</div>
      <section className="report-panel"><h2>توزیع وضعیت فعلی پرونده‌های باز</h2>{distribution.length ? <div className="distribution-list">{distribution.map(item => <div className="distribution-row" key={item.status}><span>{statusLabels[item.status] ?? item.status}</span><div className="distribution-track" aria-hidden="true"><span style={{ width: `${item.percentage}%` }} /></div><strong>{persianNumber(item.caseCount)} پرونده</strong><small>{persianNumber(Math.round(item.percentage))}٪</small></div>)}</div> : <p className="report-empty">پرونده بازی برای نمایش وجود ندارد.</p>}</section>
      <section className="report-panel"><h2>ورود پس از زمان تخمینی</h2>{overdue.length ? <div className="report-list">{overdue.map(item => <Link key={String(item.shipmentCaseId)} href={`/shipments/${item.shipmentCaseId}`}><span>{String(item.label)}</span><strong>{statusLabels[String(item.status)] ?? String(item.status)}</strong></Link>)}</div> : <p className="report-empty">موردی برای پیگیری وجود ندارد.</p>}<p className="report-note">{persianNumber(payload?.overdueCount)} پرونده با ETA گذشته؛ نبود تأیید ورود به‌تنهایی اثبات نمی‌کند خودرو وارد نشده باشد.</p>
        {(payload?.overduePagination as { nextCursor?: string | null; hasMore?: boolean } | undefined)?.hasMore && <button className="secondary-button" onClick={() => {
          const cursor = (payload?.overduePagination as { nextCursor?: string | null }).nextCursor;
          if (!cursor) return;
          const params = new URLSearchParams({ report: "overview", pageSize: "25", cursor, ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) });
          setLoading(true); fetch(`/api/reports?${params}`).then(response => response.json()).then(body => setPayload(current => current ? ({ ...body.data, overdue: [...((current.overdue as unknown[]) ?? []), ...((body.data.overdue as unknown[]) ?? [])] }) : body.data)).catch(() => setError("بارگذاری گزارش انجام نشد.")).finally(() => setLoading(false));
        }}>موارد بعدی</button>}
      </section>
    </>}
    {!loading && !error && report === "stages" && <section className="report-panel"><h2>مدت حضور در مراحل</h2>{summaries.length ? <div className="report-table-wrap"><table className="report-table"><thead><tr><th>مرحله</th><th>نمونه</th><th>تعداد معتبر</th><th>میانگین</th><th>میانه</th></tr></thead><tbody>{summaries.map((item, index) => <tr key={`${item.status}-${item.kind}-${index}`}><td>{statusLabels[String(item.status)] ?? String(item.status)}</td><td>{item.kind === "ongoing" ? "جاری" : "تکمیل‌شده"}</td><td>{persianNumber(item.sampleCount)}</td><td>{item.sufficient ? `${persianNumber(Math.round(Number(item.averageMs) / 86400000))} روز` : "داده کافی نیست"}</td><td>{item.sufficient ? `${persianNumber(Math.round(Number(item.medianMs) / 86400000))} روز` : "داده کافی نیست"}</td></tr>)}</tbody></table></div> : <p className="report-empty">داده معتبری در این بازه ثبت نشده است.</p>}<p className="report-note">فقط گذارهای معتبر ثبت‌شده محاسبه می‌شوند؛ حداقل پنج نمونه برای آمار لازم است.</p></section>}
    {!loading && !error && ["shipments", "delays", "sea", "land", "clearance"].includes(report) && <section className="report-panel"><h2>{reports.find(item => item[0] === report)?.[1]}</h2>{items.length ? <div className="report-list">{items.map((item, index) => <article key={`${String(item.shipmentCaseId ?? item.id ?? index)}-${String(item.type ?? index)}`}>
      {report === "shipments" && <><Link href={`/shipments/${item.id}`}>پرونده {String(item.id)}</Link><span>{String((item.vehicle as Record<string, unknown>)?.vin)} · {statusLabels[String(item.status)] ?? String(item.status)}</span><small>{item.lifecycle === "OPEN" ? "باز" : "بسته"} · آخرین تغییر {String(item.updatedAt)}</small></>}
      {report === "delays" && <><Link href={`/shipments/${item.shipmentCaseId}`}>پرونده {String(item.shipmentCaseId)}</Link><span>{String(item.label ?? (statusLabels[String(item.status)] ?? item.status))}</span>{item.thresholdDays ? <small>آستانه: {persianNumber(item.thresholdDays)} روز</small> : null}</>}
      {report === "sea" && <><strong>{String(item.identifier)}</strong><span>{String(item.vesselName)}</span><span>سفرهای فعال: {persianNumber((item._count as Record<string, unknown>)?.assignments)}</span><small>{String(item.destinationPort)}</small></>}
      {report === "land" && <><strong>{String((item.carrier as Record<string, unknown>)?.identifier)}</strong><span>{String((item.carrier as Record<string, unknown>)?.registrationPlate)}</span><span>{String((item.carrier as Record<string, unknown>)?.driverName)}</span><small>{String(item.origin)} ← {String(item.destination)}</small></>}
      {report === "clearance" && <><Link href={`/shipments/${item.id}`}>پرونده {String(item.id)}</Link><span>{item.clearanceResponsibility === "CUSTOMER" ? "مسئولیت مشتری" : item.clearanceResponsibility === "COMPANY" ? "ترخیص شرکت" : "مسئولیت مشخص نشده"}</span><small>{item.status === "IN_CLEARANCE" ? "در حال ترخیص" : "پشت گمرک یا تکمیل‌شده"}</small></>}
    </article>)}</div> : <p className="report-empty">داده‌ای برای نمایش وجود ندارد.</p>}</section>}
    {!loading && !error && report === "stages" && pagination?.hasMore && <div className="report-pagination"><button onClick={() => { if (pagination.nextCursor) { setStageCursor(pagination.nextCursor); setPage(value => value + 1); } }}>صفحه بعد</button></div>}
    {!loading && !error && report !== "stages" && pagination && (pagination.totalPages ?? 0) > 1 && <div className="report-pagination"><button disabled={page <= 1} onClick={() => setPage(value => value - 1)}>صفحه قبل</button><span>صفحه {persianNumber(page)} از {persianNumber(pagination.totalPages)}</span><button disabled={!pagination.hasMore} onClick={() => setPage(pagination.nextPage ?? page + 1)}>صفحه بعد</button></div>}
    {!loading && !error && !payload && <p className="report-empty">اطلاعاتی برای نمایش وجود ندارد.</p>}
  </section>;
}
