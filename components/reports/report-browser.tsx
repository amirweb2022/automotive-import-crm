"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { destinationLabel, portLabel, transportStatusLabels } from "@/lib/transport/presentation";
import { legacyShipmentStatusCodes, shipmentStatusSequence } from "@/lib/transport/status-transition";
import { userFacingError } from "@/lib/http/error-message";
import { PublicRecordFilter } from "@/components/reports/public-record-filter";

type Payload = Record<string, unknown>;
const reports = [
  ["overview", "نمای کلی"], ["shipments", "پرونده‌های حمل"], ["delays", "تأخیرها"], ["stages", "تحلیل مراحل"], ["sea", "گزارش دریایی"], ["land", "گزارش زمینی"], ["clearance", "گزارش ترخیص"],
] as const;
const persianNumber = (value: unknown) => typeof value === "number" ? new Intl.NumberFormat("fa-IR").format(value) : String(value ?? "—");
const partLabel = (value: unknown) => value === null || value === undefined || value === "" ? "تعیین نشده" : `پارت ${BigInt(String(value)).toLocaleString("fa-IR")}`;

export function ReportBrowser({ initialOverview }: { initialOverview?: Payload }) {
  const [report, setReport] = useState<(typeof reports)[number][0]>("overview");
  const [windowDays, setWindowDays] = useState(30);
  const [filters, setFilters] = useState({ from: "", to: "", status: "", lifecycle: "", destination: "", customerId: "", shipmentCaseId: "", carrierId: "", voyageId: "", q:"", vesselName:"", partNumber:"" });
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [stageCursor, setStageCursor] = useState<string | null>(null);
  const [payload, setPayload] = useState<Payload | null>(initialOverview ?? null);
  const [loading, setLoading] = useState(!initialOverview);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (report === "overview" && initialOverview && page === 1 && Object.values(appliedFilters).every(value => !value)) return;
    const controller = new AbortController();
    const supported = Object.fromEntries(Object.entries(appliedFilters).filter(([key, value]) => value && !(report === "overview" && ["destination", "carrierId", "voyageId"].includes(key)) && !(key === "voyageId" && !["overview", "shipments", "delays", "stages", "sea"].includes(report)) && !(key === "carrierId" && !["overview", "shipments", "delays", "stages", "land"].includes(report)) && !(key === "destination" && report === "clearance")));
    const params = new URLSearchParams({ report, windowDays: String(windowDays), page: String(page), pageSize: "25", ...supported, ...(report === "overview" && stageCursor ? { cursor: stageCursor } : {}), ...(report === "stages" && stageCursor ? { stageCursor } : {}) });
    const statusTimer = window.setTimeout(() => { setLoading(true); setError(null); }, 0);
    fetch(`/api/reports?${params}`, { signal: controller.signal }).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(userFacingError(body, response.status));
      return body.data as Payload;
    }).then(setPayload).catch(reason => { if (reason.name !== "AbortError") setError(userFacingError({ message: reason instanceof Error ? reason.message : undefined }, 0)); }).finally(() => setLoading(false));
    return () => { window.clearTimeout(statusTimer); controller.abort(); };
  }, [report, windowDays, page, stageCursor, refreshKey, initialOverview, appliedFilters]);

  const updateFilter = (key: keyof typeof filters, value: string) => {
    setFilters(current => ({ ...current, [key]: value }));
  };

  const isInitialOverview = report === "overview" && Boolean(initialOverview) && page === 1 && Object.values(appliedFilters).every(value => !value);
  const visiblePayload = isInitialOverview ? initialOverview : payload;
  const visibleLoading = isInitialOverview ? false : loading;
  const visibleError = isInitialOverview ? null : error;
  const metrics = visiblePayload?.metrics as Record<string, unknown> | undefined;
  const distribution = (visiblePayload?.distribution as Array<{ status: string; caseCount: number; percentage: number }> | undefined) ?? [];
  const items = (visiblePayload?.items as Array<Record<string, unknown>> | undefined) ?? [];
  const pagination = visiblePayload?.pagination as { page?: number; pageSize?: number; total?: number; totalPages?: number; hasMore: boolean; nextPage?: number | null; nextCursor?: string | null } | undefined;
  const overdue = (visiblePayload?.overdue as Array<Record<string, unknown>> | undefined) ?? [];
  const summaries = (visiblePayload?.summaries as Array<Record<string, unknown>> | undefined) ?? [];

  const exportFilters = Object.fromEntries(Object.entries(appliedFilters).filter(([key, value]) => value && !(report === "overview" && ["destination", "carrierId", "voyageId"].includes(key)) && !(key === "voyageId" && !["overview", "shipments", "delays", "stages", "sea"].includes(report)) && !(key === "carrierId" && !["overview", "shipments", "delays", "stages", "land"].includes(report)) && !(key === "destination" && report === "clearance")));
  const exportQuery = new URLSearchParams({ report, windowDays: String(windowDays), ...exportFilters });
  const selectClass = "min-h-11 w-full rounded-[var(--radius-control)] border border-slate-300 bg-white px-3 text-sm text-slate-800 shadow-sm outline-none focus-visible:border-indigo-500 focus-visible:ring-4 focus-visible:ring-indigo-100";
  const fieldClass = "grid min-w-0 gap-1.5 text-xs font-semibold text-slate-700";
  const panelClass = "grid min-w-0 gap-4 rounded-[var(--radius-card)] border border-slate-200 bg-white p-4 shadow-[var(--shadow-card)] sm:p-6";
  return <section className="grid min-w-0 gap-5" dir="rtl">
    <PageHeader eyebrow="گزارش‌های عملیاتی" title="داشبورد مدیریت" description="آمار جاری پرونده‌ها و تحلیل مسیر عملیات" actions={<><a className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100" href={`/api/reports/export?format=csv&${exportQuery}`}>خروجی CSV</a><a className="inline-flex min-h-10 items-center justify-center rounded-xl bg-indigo-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200" href={`/api/reports/export?format=xlsx&${exportQuery}`}>خروجی Excel</a><Link className="inline-flex min-h-10 items-center justify-center rounded-xl px-4 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100" href="/shipments">فهرست پرونده‌ها</Link></>} />
    <nav className="flex min-w-0 gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm" aria-label="گزارش‌ها">{reports.map(([value, label]) => <Button key={value} type="button" size="sm" variant={report === value ? "primary" : "ghost"} aria-pressed={report === value} onClick={() => { setReport(value); setPage(1); setStageCursor(null); }}>{label}</Button>)}</nav>
    <fieldset className="grid min-w-0 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4 sm:p-5"><legend className="px-2 text-sm font-bold text-slate-800">فیلترهای گزارش</legend>
      <label className={fieldClass}>از تاریخ<JalaliDatePicker value={filters.from} onChange={value => updateFilter("from", value ?? "")} /></label>
      <label className={fieldClass}>تا تاریخ (شامل این روز)<JalaliDatePicker value={filters.to} onChange={value => updateFilter("to", value ?? "")} /></label>
      <label className={fieldClass}>جست‌وجوی کشتی یا پارت<Input value={filters.q} onChange={event => updateFilter("q",event.target.value)}/></label>
      <label className={fieldClass}>نام کشتی<Input value={filters.vesselName} onChange={event => updateFilter("vesselName",event.target.value)}/></label>
      <label className={fieldClass}>پارت<Input dir="ltr" inputMode="numeric" value={filters.partNumber} onChange={event => updateFilter("partNumber",event.target.value)}/></label>
      <label className={fieldClass}>وضعیت فعلی<select className={selectClass} value={filters.status} onChange={event => updateFilter("status", event.target.value)}><option value="">همه وضعیت‌ها</option>{[...shipmentStatusSequence, ...legacyShipmentStatusCodes].map(value => <option key={value} value={value}>{transportStatusLabels[value] ?? value}</option>)}</select></label>
      <label className={fieldClass}>چرخه پرونده<select className={selectClass} value={filters.lifecycle} onChange={event => updateFilter("lifecycle", event.target.value)}><option value="">همه پرونده‌ها</option><option value="OPEN">باز</option><option value="CLOSED">بسته</option></select></label>
      {report !== "overview" && <>
      <label className={fieldClass}>مقصد<Input value={filters.destination} onChange={event => updateFilter("destination", event.target.value)} /></label>
      <label className={fieldClass}>شناسه حامل<Input dir="ltr" value={filters.carrierId} onChange={event => updateFilter("carrierId", event.target.value)} /></label>
      <label className={fieldClass}>شناسه سفر دریایی<Input dir="ltr" value={filters.voyageId} onChange={event => updateFilter("voyageId", event.target.value)} /></label>
      </>}
      <PublicRecordFilter label="مشتری" endpoint="/api/customers" value={filters.customerId} onChange={value => updateFilter("customerId", value)} />
      <PublicRecordFilter label="پرونده حمل" endpoint="/api/transport-select/all-cases" value={filters.shipmentCaseId} onChange={value => updateFilter("shipmentCaseId", value)} />
      <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4"><Button type="button" onClick={() => { setAppliedFilters(filters); setPage(1); setStageCursor(null); }}>اعمال فیلتر</Button><Button type="button" variant="secondary" onClick={() => { const empty = { from: "", to: "", status: "", lifecycle: "", destination: "", customerId: "", shipmentCaseId: "", carrierId: "", voyageId: "", q:"", vesselName:"", partNumber:"" }; setFilters(empty); setAppliedFilters(empty); setPage(1); setStageCursor(null); }}>حذف فیلترها</Button></div>
    </fieldset>
    {report === "stages" && <label className={`${fieldClass} max-w-sm`}>بازه تحلیل
      <select className={selectClass} value={windowDays} onChange={event => { setWindowDays(Number(event.target.value)); setPage(1); setStageCursor(null); }}><option value={30}>۳۰ روز</option><option value={90}>۹۰ روز</option><option value={180}>۱۸۰ روز</option><option value={365}>۳۶۵ روز</option></select>
    </label>}
    {visibleLoading && <div className="rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center text-sm text-slate-600 shadow-sm" role="status" aria-live="polite">در حال دریافت اطلاعات گزارش…</div>}
    {!visibleLoading && visibleError && <div className="grid gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900 sm:flex sm:items-center sm:justify-between" role="alert"><p>{visibleError}</p><Button type="button" variant="danger" onClick={() => setRefreshKey(value => value + 1)}>تلاش دوباره</Button></div>}
    {!visibleLoading && !visibleError && report === "overview" && <>
      <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-5">{[["خودروهای ثبت‌شده", metrics?.vehicleCount], ["کل پرونده‌ها", metrics?.caseCount], ["پرونده‌های باز", metrics?.openCaseCount], ["پرونده‌های بسته", metrics?.closedCaseCount], ["بسته‌شده در ۳۰ روز", metrics?.recentlyClosedCaseCount]].map(([label, value]) => <Card className="grid min-h-28 content-between gap-4" key={String(label)}><span className="text-xs font-semibold text-slate-500">{String(label)}</span><strong className="text-3xl font-bold tabular-nums text-slate-950">{persianNumber(value)}</strong><small className="text-xs text-slate-500">واحد: {String(label).includes("خودرو") ? "خودرو" : "پرونده"}</small></Card>)}</div>
      <section className={panelClass}><h2 className="text-base font-bold text-slate-900">توزیع وضعیت فعلی پرونده‌های باز</h2>{distribution.length ? <div className="grid gap-3">{distribution.map(item => <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(8rem,1fr)_minmax(8rem,2fr)_auto_auto] sm:gap-4" key={item.status}><span className="text-sm font-medium text-slate-700">{transportStatusLabels[item.status] ?? item.status}</span><div className="col-span-2 h-2 overflow-hidden rounded-full bg-slate-100 sm:col-span-1" aria-hidden="true"><span className="block h-full rounded-full bg-indigo-600" style={{ width: `${item.percentage}%` }} /></div><strong className="text-sm tabular-nums text-slate-800">{persianNumber(item.caseCount)} پرونده</strong><small className="text-xs text-slate-500">{persianNumber(Math.round(item.percentage))}٪</small></div>)}</div> : <p className="text-sm text-slate-500">پرونده بازی برای نمایش وجود ندارد.</p>}</section>
      <section className={panelClass}><h2 className="text-base font-bold text-slate-900">ورود پس از زمان تخمینی</h2>{overdue.length ? <div className="grid divide-y divide-slate-100">{overdue.map(item => <Link className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm hover:text-indigo-700" key={String(item.shipmentCaseId)} href={`/shipments/${item.shipmentCaseId}`}><span>{String(item.label)}</span><strong className="text-xs text-slate-600">{transportStatusLabels[String(item.status)] ?? String(item.status)}</strong></Link>)}</div> : <p className="text-sm text-slate-500">موردی برای پیگیری وجود ندارد.</p>}<p className="rounded-xl border-r-2 border-indigo-500 bg-indigo-50/70 px-4 py-3 text-sm leading-7 text-slate-700">{persianNumber(visiblePayload?.overdueCount)} پرونده با ETA گذشته؛ نبود تأیید ورود به‌تنهایی اثبات نمی‌کند خودرو وارد نشده باشد.</p>
        {(visiblePayload?.overduePagination as { nextCursor?: string | null; hasMore?: boolean } | undefined)?.hasMore && <Button type="button" variant="secondary" onClick={() => {
          const cursor = (visiblePayload?.overduePagination as { nextCursor?: string | null }).nextCursor;
          if (!cursor) return;
          const params = new URLSearchParams({ report: "overview", pageSize: "25", cursor, ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) });
          setLoading(true); fetch(`/api/reports?${params}`).then(async response => { const body = await response.json(); if (!response.ok) throw new Error(userFacingError(body, response.status)); return body; }).then(body => setPayload(current => current ? ({ ...body.data, overdue: [...((current.overdue as unknown[]) ?? []), ...((body.data.overdue as unknown[]) ?? [])] }) : body.data)).catch(reason => setError(userFacingError({ message: reason instanceof Error ? reason.message : undefined }, 0))).finally(() => setLoading(false));
        }}>موارد بعدی</Button>}
      </section>
    </>}
    {!visibleLoading && !visibleError && report === "stages" && <section className={panelClass}><h2 className="text-base font-bold text-slate-900">مدت حضور در مراحل</h2>{summaries.length ? <Table><TableHeader><TableRow><TableHead>مرحله</TableHead><TableHead>نمونه</TableHead><TableHead>تعداد معتبر</TableHead><TableHead>میانگین</TableHead><TableHead>میانه</TableHead></TableRow></TableHeader><TableBody>{summaries.map((item, index) => <TableRow key={`${item.status}-${item.kind}-${index}`}><TableCell>{transportStatusLabels[String(item.status)] ?? String(item.status)}</TableCell><TableCell>{item.kind === "ongoing" ? "جاری" : "تکمیل‌شده"}</TableCell><TableCell>{persianNumber(item.sampleCount)}</TableCell><TableCell>{item.sufficient ? `${persianNumber(Math.round(Number(item.averageMs) / 86400000))} روز` : "داده کافی نیست"}</TableCell><TableCell>{item.sufficient ? `${persianNumber(Math.round(Number(item.medianMs) / 86400000))} روز` : "داده کافی نیست"}</TableCell></TableRow>)}</TableBody></Table> : <p className="text-sm text-slate-500">داده معتبری در این بازه ثبت نشده است.</p>}<p className="text-xs leading-6 text-slate-500">فقط گذارهای معتبر ثبت‌شده محاسبه می‌شوند؛ حداقل پنج نمونه برای آمار لازم است.</p></section>}
    {!visibleLoading && !visibleError && ["shipments", "delays", "sea", "land", "clearance"].includes(report) && <section className={panelClass}><h2 className="text-base font-bold text-slate-900">{reports.find(item => item[0] === report)?.[1]}</h2>{items.length ? <div className="grid divide-y divide-slate-100">{items.map((item, index) => <article className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm" key={`${String(item.shipmentCaseId ?? item.id ?? index)}-${String(item.type ?? index)}`}>
      {["shipments","delays","clearance"].includes(report) && <small>نام کشتی: {String((item.vehicle as Record<string,unknown>|undefined)?.vesselName ?? "تعیین نشده")} · پارت: {partLabel((item.vehicle as Record<string,unknown>|undefined)?.partNumber)}</small>}
      {report === "shipments" && <><Link href={`/shipments/${item.id}`}>پرونده {String(item.id)}</Link><span>{((item.vehicles as Array<{ vehicle: { vin: string } }> | undefined) ?? []).map(membership => membership.vehicle.vin).join("، ")} · {transportStatusLabels[String(item.status)] ?? String(item.status)}</span><small>{item.lifecycle === "OPEN" ? "باز" : "بسته"} · آخرین تغییر {String(item.updatedAt)}</small></>}
      {report === "delays" && <><Link href={`/shipments/${item.shipmentCaseId}`}>پرونده {String(item.shipmentCaseId)}</Link><span>{String(item.label ?? (transportStatusLabels[String(item.status)] ?? item.status))}</span>{item.thresholdDays ? <small>آستانه: {persianNumber(item.thresholdDays)} روز</small> : null}</>}
      {report === "sea" && <><strong>{String(item.identifier)}</strong><span>{String(item.vesselName)}</span><span>خودروهای تخصیص‌یافته: {persianNumber(item.vehicleCount)}</span><small>{portLabel(String(item.destinationPort ?? ""))}</small></>}
      {report === "land" && <><strong>{String((item.carrier as Record<string, unknown>)?.identifier)}</strong><span>{String((item.carrier as Record<string, unknown>)?.registrationPlate)}</span><span>{String((item.carrier as Record<string, unknown>)?.driverName)}</span><small>{portLabel(String(item.origin ?? ""))} ← {destinationLabel(String(item.destination ?? ""))}</small></>}
      {report === "clearance" && <><Link href={`/shipments/${item.id}`}>پرونده {String(item.id)}</Link><span>{item.clearanceResponsibility === "CUSTOMER" ? "مسئولیت مشتری" : item.clearanceResponsibility === "COMPANY" ? "ترخیص شرکت" : "مسئولیت مشخص نشده"}</span><small>{item.status === "IN_CLEARANCE" ? "در حال ترخیص" : "پشت گمرک یا تکمیل‌شده"}</small></>}
    </article>)}</div> : <p className="text-sm text-slate-500">داده‌ای برای نمایش وجود ندارد.</p>}</section>}
    {!visibleLoading && !visibleError && report === "stages" && pagination?.hasMore && <div className="flex justify-center"><Button type="button" variant="secondary" onClick={() => { if (pagination.nextCursor) { setStageCursor(pagination.nextCursor); setPage(value => value + 1); } }}>صفحه بعد</Button></div>}
    {!visibleLoading && !visibleError && report !== "stages" && pagination && (pagination.totalPages ?? 0) > 1 && <div className="flex flex-wrap items-center justify-center gap-3"><Button type="button" variant="secondary" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>صفحه قبل</Button><span className="text-sm text-slate-600">صفحه {persianNumber(page)} از {persianNumber(pagination.totalPages)}</span><Button type="button" variant="secondary" disabled={!pagination.hasMore} onClick={() => setPage(pagination.nextPage ?? page + 1)}>صفحه بعد</Button></div>}
    {!visibleLoading && !visibleError && !visiblePayload && <Card className="text-center text-sm text-slate-500">اطلاعاتی برای نمایش وجود ندارد.</Card>}
  </section>;
}
