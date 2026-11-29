import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAuth } from "@/lib/auth";
import { smsService } from "@/lib/sms/service";

const labels: Record<string, string> = { PENDING: "در صف پایگاه داده", SKIPPED: "رد شده", FAILED: "ناموفق", SENT: "پذیرفته‌شده توسط ارائه‌دهنده" };
const events: Record<string, string> = { LOADED_ON_VESSEL: "بارگیری روی کشتی", AT_SEA: "حرکت دریایی", UNLOADED_AT_LENGEH: "تخلیه در بندر لنگه", WAITING_FOR_CARRIER: "آماده حمل زمینی", IN_TRANSIT_TO_DESTINATION: "حرکت به مقصد", ARRIVED_BEHIND_FENCE: "ورود به محوطه گمرکی", IN_CLEARANCE: "آغاز ترخیص", CLEARED: "پایان ترخیص" };
const selectClass = "min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-800 shadow-sm outline-none focus-visible:border-indigo-500 focus-visible:ring-4 focus-visible:ring-indigo-100";

export default async function SmsPage({ searchParams }: PageProps<"/sms">) {
  await requireAuth();
  const params = await searchParams;
  const data = await smsService.listEvents(params as Record<string, unknown>);

  return <PageContainer className="gap-5">
    <PageHeader eyebrow="گزارش و صف پیامک" title="رویدادهای پیامکی" description="پیگیری وضعیت ثبت و پردازش پیام‌های مرتبط با پرونده‌ها." actions={<Link className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100" href="/sms/templates">مدیریت قالب‌ها</Link>} />
    <p role="note" className="rounded-2xl border-r-4 border-indigo-500 bg-indigo-50 px-4 py-3 text-sm leading-7 text-indigo-950">وضعیت «در صف پایگاه داده» به معنی ثبت در صف است و پیامک ارسال نشده است.</p>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Object.entries(data.counts).map(([status, count]) => <Card className="grid gap-2" key={status}><span className="text-xs font-semibold text-slate-500">{labels[status] ?? status}</span><strong className="text-2xl font-bold tabular-nums text-slate-900">{count.toLocaleString("fa-IR")}</strong></Card>)}</div>
    <Card><form className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(14rem,1fr)_minmax(12rem,auto)_minmax(12rem,auto)_auto]" role="search">
      <label className="grid gap-1.5 text-xs font-semibold text-slate-700"><span>جست‌وجو</span><Input name="q" defaultValue={String(params.q ?? "")} placeholder="جست‌وجو بر اساس شماره شاسی یا مشتری"/></label>
      <label className="grid gap-1.5 text-xs font-semibold text-slate-700"><span>رویداد</span><select className={selectClass} name="eventType" defaultValue={String(params.eventType ?? "")}><option value="">همه رویدادها</option>{Object.entries(events).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="grid gap-1.5 text-xs font-semibold text-slate-700"><span>وضعیت</span><select className={selectClass} name="status" defaultValue={String(params.status ?? "")}><option value="">همه وضعیت‌ها</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <Button type="submit" variant="secondary" className="self-end">اعمال فیلتر</Button>
    </form></Card>
    {data.items.length ? <Table><TableHeader><TableRow><TableHead>خودرو</TableHead><TableHead>مشتری</TableHead><TableHead>رویداد</TableHead><TableHead>وضعیت</TableHead><TableHead>شماره مقصد</TableHead><TableHead>زمان ثبت</TableHead></TableRow></TableHeader><TableBody>{data.items.map(event => <TableRow key={event.id}><TableCell><Link className="font-semibold text-indigo-700 hover:underline" href={`/sms/${event.id}`} dir="ltr">{event.vehicle.vin}</Link></TableCell><TableCell>{event.customer?.displayName ?? "—"}</TableCell><TableCell>{events[event.eventType] ?? event.eventType}</TableCell><TableCell><StatusBadge tone={event.status.toLowerCase()}>{labels[event.status] ?? event.status}</StatusBadge></TableCell><TableCell dir="ltr">{event.recipientPhone ?? "—"}</TableCell><TableCell>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" }).format(event.createdAt)}</TableCell></TableRow>)}</TableBody></Table> : <EmptyState title="رویدادی برای نمایش وجود ندارد" description="فیلترها را تغییر دهید یا پس از ثبت رویدادهای جدید دوباره بررسی کنید."/>}
    <p className="text-center text-xs text-slate-500">صفحه {data.page.toLocaleString("fa-IR")} از {data.totalPages.toLocaleString("fa-IR")} · {data.total.toLocaleString("fa-IR")} رویداد</p>
  </PageContainer>;
}
