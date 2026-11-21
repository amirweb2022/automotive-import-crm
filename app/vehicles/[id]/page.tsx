import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { vehicleService } from "@/lib/vehicles/service";
import { CustomerRelationshipControl } from "@/components/customers/customer-relationship-control";
import { StartClearanceButton } from "@/components/clearance/actions";
import { VehicleCosts } from "@/components/vehicles/vehicle-costs";

export const dynamic = "force-dynamic";

const statusFa: Record<string, string> = {
  RECEIVED_IN_DUBAI: "دریافت‌شده در دبی", LOADED_ON_VESSEL: "بارگیری روی شناور", AT_SEA: "در مسیر دریایی",
  UNLOADED_AT_LENGEH: "تخلیه‌شده در بندر لنگه", WAITING_FOR_CARRIER: "در انتظار حمل زمینی",
  IN_TRANSIT_TO_DESTINATION: "در مسیر مقصد", ARRIVED_BEHIND_FENCE: "رسیده پشت گمرک",
  IN_CLEARANCE: "در حال ترخیص", CLEARED: "ترخیص‌شده",
};
const date = (value: Date) => new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Tehran" }).format(value);

export default async function VehicleDetailsPage({ params }: PageProps<"/vehicles/[id]">) {
  await requireAuth();
  const { id } = await params;
  if (!/^[a-zA-Z0-9_-]{1,40}$/.test(id)) notFound();
  let vehicle;
  try {
    vehicle = await vehicleService.get(id);
  } catch {
    return <section className="vehicle-page" dir="rtl"><div className="state-panel" role="alert"><h1>دریافت اطلاعات ناموفق بود</h1><p>اتصال پایگاه داده را بررسی کنید.</p></div></section>;
  }
  if (!vehicle) notFound();
  const currentCase = vehicle.shipmentCases.find(item => item.lifecycle === "OPEN");
  const currentRelationship = vehicle.customerRelationships.find(item => !item.endedAt);

  return <section className="vehicle-page" dir="rtl">
    <div className="page-heading"><div><p className="eyebrow"><Link href="/vehicles">خودروها</Link> / جزئیات</p><h1>{vehicle.manufacturer} {vehicle.model}</h1><p className="subtitle" dir="ltr">{vehicle.vin}</p></div><Link className="secondary-button" href="/vehicles">بازگشت به فهرست</Link></div>
    <article className="details-card"><h2>مشخصات خودرو</h2><dl className="details-grid">
      <Detail label="شماره شاسی (VIN)" value={vehicle.vin} ltr/><Detail label="سازنده / برند" value={vehicle.manufacturer}/><Detail label="مدل" value={vehicle.model}/>
      <Detail label="سال ساخت" value={vehicle.modelYear.toLocaleString("fa-IR")}/><Detail label="رنگ بدنه" value={vehicle.exteriorColor || "ثبت نشده"}/>
      <Detail label="تاریخ ثبت" value={date(vehicle.createdAt)}/><Detail label="آخرین به‌روزرسانی" value={date(vehicle.updatedAt)}/>
    </dl><div className="notes-block"><h3>یادداشت</h3><p>{vehicle.notes || "یادداشتی ثبت نشده است."}</p></div></article>
    <article className="details-card"><CustomerRelationshipControl vehicleId={vehicle.id} current={currentRelationship?.customer ?? null}/><h3>تاریخچه ارتباط با مشتری</h3>{vehicle.customerRelationships.length ? <ol className="timeline">{vehicle.customerRelationships.map(item=><li key={item.id}><p><Link className="text-link" href={`/customers/${item.customer.id}`}>{item.customer.displayName}</Link> · <span dir="ltr">{item.customer.phone}</span></p><p>{item.endedAt ? `پایان: ${date(item.endedAt)}` : "ارتباط فعلی"} · شروع: {date(item.startedAt)} · ثبت‌کننده: {item.createdBy.fullName}</p>{item.changeReason&&<p>دلیل تغییر: {item.changeReason}</p>}</li>)}</ol>:<p>سابقه‌ای ثبت نشده است.</p>}</article>
    <article className="details-card"><h2>پرونده‌های حمل</h2>
      {currentCase ? <><p>وضعیت فعلی حمل: <strong>{statusFa[currentCase.status] || currentCase.status}</strong> · چرخه پرونده: {currentCase.lifecycle === "OPEN" ? "باز" : "بسته"} · مسئول ترخیص: {currentCase.clearanceResponsibility === "COMPANY" ? "شرکت" : currentCase.clearanceResponsibility === "CUSTOMER" ? "مشتری" : "تعیین‌نشده"} · زمان تخمینی: {currentCase.estimatedArrivalAt ? date(currentCase.estimatedArrivalAt) : "ثبت‌نشده"} · محل پارک: {currentCase.parkingHistory[0]?.newValue ?? "ثبت‌نشده"} · تحویل مدارک: {currentCase.handovers.length ? "ثبت‌شده" : "ثبت‌نشده"} · <Link className="text-link" href={`/shipments/${currentCase.id}`}>مشاهده پرونده فعال و تاریخچه حمل</Link></p>
        {currentCase.transportLegs.map(leg => <p key={leg.id}>حمل {leg.endedAt ? "پایان‌یافته" : "فعلی"}: <Link className="text-link" href={leg.seaAssignment ? `/voyages/${leg.seaAssignment.voyage.id}` : leg.roadAssignment ? `/carrier-trips/${leg.roadAssignment.trip.id}` : `/shipments/${currentCase.id}`}>{leg.seaAssignment?.voyage.identifier || leg.roadAssignment?.trip.destination || "مشاهده سابقه حمل"}</Link></p>)}
      </> : <p>پرونده فعالی ثبت نشده است.</p>}
      {vehicle.shipmentCases.map(item => <p key={item.id}><Link className="text-link" href={`/shipments/${item.id}`}>پرونده {item.id}</Link> · {statusFa[item.status] || item.status} · {item.lifecycle === "OPEN" ? "باز" : `بسته در ${item.closedAt ? date(item.closedAt) : ""}`} · مسئول ترخیص: {item.clearanceResponsibility === "COMPANY" ? "شرکت" : item.clearanceResponsibility === "CUSTOMER" ? "مشتری" : "تعیین‌نشده"} · زمان تخمینی: {item.estimatedArrivalAt ? date(item.estimatedArrivalAt) : "ثبت‌نشده"} · محل پارک: {item.parkingHistory[0]?.newValue ?? "ثبت‌نشده"} · تحویل مدارک: {item.handovers.length ? item.handovers[0].recipientName : "ثبت‌نشده"}{item.clearanceProcess && <> · <Link className="text-link" href={`/clearance/${item.clearanceProcess.id}`}>پیشرفت ترخیص ({item.clearanceProcess.steps.filter(step=>step.completedAt).length.toLocaleString("fa-IR")} از {item.clearanceProcess.steps.length.toLocaleString("fa-IR")})</Link></>}{item.status === "ARRIVED_BEHIND_FENCE" && item.lifecycle === "OPEN" && item.clearanceResponsibility === "COMPANY" && !item.clearanceProcess && <span> · <StartClearanceButton shipmentCaseId={item.id}/></span>}</p>)}
    </article>
    <VehicleCosts vehicleId={vehicle.id}/>
  </section>;
}

function Detail({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return <div><dt>{label}</dt><dd dir={ltr ? "ltr" : undefined}>{value}</dd></div>;
}
