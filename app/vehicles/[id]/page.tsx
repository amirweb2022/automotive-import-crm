import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { vehicleService } from "@/lib/vehicles/service";
import { formatManufacturingYear, vehicleStatusLabel } from "@/lib/vehicles/presentation";
import { CustomerRelationshipControl } from "@/components/customers/customer-relationship-control";
import { StartClearanceButton } from "@/components/clearance/actions";
import { canStartClearance } from "@/lib/clearance/rules";
import { VehicleCosts } from "@/components/vehicles/vehicle-costs";
import { CopyVinButton } from "@/components/vehicles/copy-vin-button";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { query } from "@/lib/db";
import { OwnershipTransfer } from "@/components/vehicles/ownership-transfer";
import { formatPart } from "@/lib/vessels/part";

export const dynamic = "force-dynamic";

const instant = (value: Date) => new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Tehran", calendar: "persian" }).format(value);
const operationalDate = (value: Date) => new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeZone: "UTC", calendar: "persian" }).format(new Date(`${value.toISOString().slice(0, 10)}T12:00:00Z`));
const panel = "grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";
const notRecorded = "ثبت‌نشده";

export default async function VehicleDetailsPage({ params }: PageProps<"/vehicles/[id]">) {
  await requireAuth();
  const { id } = await params;
  if (!/^[a-zA-Z0-9_-]{1,40}$/.test(id)) notFound();
  let vehicle;
  try { vehicle = await vehicleService.get(id); }
  catch { return <main className="mx-auto max-w-7xl p-4 sm:p-8" dir="rtl"><Card role="alert"><h1 className="text-xl font-bold">دریافت اطلاعات ناموفق بود</h1><p className="mt-2 text-sm text-slate-600">اتصال پایگاه داده را بررسی کنید.</p></Card></main>; }
  if (!vehicle) notFound();
  const shipmentCases = vehicle.shipmentCases;
  const currentCase = shipmentCases.find(item => item.lifecycle === "OPEN");
  const currentRelationship = vehicle.customerRelationships.find(item => !item.endedAt);
  const owners = (await query<{ id: string; displayName: string }>(`SELECT id, display_name AS "displayName" FROM customers ORDER BY display_name ASC LIMIT 500`)).rows;

  return <main className="mx-auto grid max-w-7xl gap-5 p-4 sm:p-6 lg:p-8" dir="rtl">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div className="grid gap-2"><p className="text-sm text-slate-500"><Link className="text-indigo-700 hover:underline" href="/vehicles">خودروها</Link> / جزئیات خودرو</p><h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{[vehicle.manufacturer, vehicle.model].filter(Boolean).join(" ") || "خودرو"}</h1><div className="flex flex-wrap items-center gap-3"><code className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800" dir="ltr">{vehicle.vin}</code><CopyVinButton vin={vehicle.vin}/>{currentCase&&<StatusBadge>{vehicleStatusLabel(currentCase.status)}</StatusBadge>}</div></div><Link className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600" href="/vehicles">بازگشت به فهرست</Link></header>
    <Card><h2 className="text-lg font-semibold text-slate-900">مشخصات خودرو</h2><dl className="mt-1 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Detail label="شماره شاسی (VIN)" value={vehicle.vin} ltr/><Detail label="سازنده / برند" value={vehicle.manufacturer ?? notRecorded}/><Detail label="مدل" value={vehicle.model ?? notRecorded}/>
      <Detail label="سال ساخت" value={formatManufacturingYear(vehicle.modelYear)} ltr/><Detail label="رنگ بدنه" value={vehicle.exteriorColor || notRecorded}/>
      <Detail label="نام کشتی" value={currentCase?.vesselAssignments[0]?.vesselShipment.vesselName ?? notRecorded}/><Detail label="پارت" value={formatPart(currentCase?.vesselAssignments[0]?.vesselShipment.partNumber)}/>
      <Detail label="تاریخ ثبت" value={instant(vehicle.createdAt)}/><Detail label="آخرین به‌روزرسانی" value={instant(vehicle.updatedAt)}/>
    </dl><div className="border-t border-slate-100 pt-4"><h3 className="text-sm font-semibold text-slate-700">یادداشت</h3><p className="mt-1 whitespace-pre-wrap text-sm leading-7 text-slate-600">{vehicle.notes || "یادداشتی ثبت نشده است."}</p></div></Card>
    <section className={panel}><CustomerRelationshipControl vehicleId={vehicle.id} current={currentRelationship?.customer ?? null}/><h3 className="text-base font-semibold text-slate-900">تاریخچه ارتباط با مشتری</h3>{vehicle.customerRelationships.length ? <ol className="grid gap-3">{vehicle.customerRelationships.map(item=><li className="rounded-lg border border-slate-200 p-4" key={item.id}><p><Link className="font-semibold text-indigo-700 hover:underline" href={`/customers/${item.customer.id}`}>{item.customer.displayName}</Link> · <span dir="ltr">{item.customer.phone}</span></p><p className="mt-1 text-sm leading-6 text-slate-600">{item.endedAt ? `پایان: ${instant(item.endedAt)}` : "ارتباط فعلی"} · شروع: {instant(item.startedAt)} · ثبت‌کننده: {item.createdBy.fullName}</p>{item.changeReason&&<p className="mt-1 text-sm text-slate-600">دلیل تغییر: {item.changeReason}</p>}</li>)}</ol>:<p className="text-sm text-slate-500">سابقه‌ای ثبت نشده است.</p>}</section>
    <section className={panel}><h2 className="text-lg font-semibold text-slate-900">پرونده‌های حمل و پیشرفت ترخیص</h2>
      {currentCase ? <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-4 text-sm leading-7"><p>وضعیت فعلی حمل: <strong>{vehicleStatusLabel(currentCase.status)}</strong> · چرخه پرونده: {currentCase.lifecycle === "OPEN" ? "باز" : "بسته"} · مسئول ترخیص: {currentCase.clearanceResponsibility === "COMPANY" ? "شرکت" : currentCase.clearanceResponsibility === "CUSTOMER" ? "مشتری" : "تعیین‌نشده"} · زمان تخمینی: {currentCase.estimatedArrivalAt ? operationalDate(currentCase.estimatedArrivalAt) : notRecorded} · محل پارک: {currentCase.parkingHistory[0]?.newValue ?? notRecorded} · تحویل مدارک: {currentCase.handovers.length ? "ثبت‌شده" : notRecorded} · <Link className="font-semibold text-indigo-700 hover:underline" href={`/shipments/${currentCase.id}`}>مشاهده پرونده فعال و تاریخچه حمل</Link></p>
        {currentCase.transportLegs.map((leg: { id: string; endedAt: Date | null; seaAssignment: { voyage: { identifier: string } } | null; roadAssignment: { trip: { destination: string } } | null }) => <p key={leg.id}>??? {leg.endedAt ? "???????????" : "????"}: {leg.seaAssignment ? `??? ?????? ${leg.seaAssignment.voyage.identifier}` : leg.roadAssignment ? `??? ????? ?? ${leg.roadAssignment.trip.destination}` : "????? ???"}</p>)}</div> : <p className="text-sm text-slate-500">پرونده فعالی ثبت نشده است.</p>}
      <div className="grid gap-3">{shipmentCases.map(item=><article className="rounded-lg border border-slate-200 p-4 text-sm leading-7" key={item.id}><Link className="font-semibold text-indigo-700 hover:underline" href={`/shipments/${item.id}`}>پرونده <bdi>{item.identifier}</bdi></Link> · {vehicleStatusLabel(item.status)} · خودرو: <bdi>{vehicle.identifier} · {vehicle.vin}</bdi> · نام کشتی: {item.vesselAssignments[0]?.vesselShipment.vesselName ?? notRecorded} · پارت: {formatPart(item.vesselAssignments[0]?.vesselShipment.partNumber)} · {item.lifecycle === "OPEN" ? "باز" : `بسته در ${item.closedAt ? instant(item.closedAt) : ""}`} · مسئول ترخیص: {item.clearanceResponsibility === "COMPANY" ? "شرکت" : item.clearanceResponsibility === "CUSTOMER" ? "مشتری" : "تعیین‌نشده"} · زمان تخمینی: {item.estimatedArrivalAt ? operationalDate(item.estimatedArrivalAt) : notRecorded} · محل پارک: {item.parkingHistory[0]?.newValue ?? notRecorded} · تحویل مدارک: {item.handovers.length ? item.handovers[0].recipientName : notRecorded}{item.clearanceProcess && <> · <Link className="font-semibold text-indigo-700 hover:underline" href={`/clearance/${item.clearanceProcess.id}`}>پیشرفت ترخیص ({item.clearanceProcess.steps.filter((step: { completedAt: Date | null })=>step.completedAt).length.toLocaleString("fa-IR")} از {item.clearanceProcess.steps.length.toLocaleString("fa-IR")})</Link></>}{canStartClearance({ lifecycle: item.lifecycle, status: item.status, clearanceResponsibility: item.clearanceResponsibility, hasProcess: Boolean(item.clearanceProcess) }) && <span> · <StartClearanceButton shipmentCaseId={item.id}/></span>}</article>)}</div>
    </section>
    <VehicleCosts vehicleId={vehicle.id}/>
  <OwnershipTransfer vehicleId={vehicle.id} owners={owners} history={vehicle.ownershipHistory}/></main>;
}

function Detail({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) { return <div className="min-w-0"><dt className="text-xs font-medium text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm font-medium text-slate-900" dir={ltr ? "ltr" : undefined}>{value}</dd></div>; }
