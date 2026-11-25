import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { vehicleService } from "@/lib/vehicles/service";
import { CustomerRelationshipControl } from "@/components/customers/customer-relationship-control";
import { StartClearanceButton } from "@/components/clearance/actions";
import { VehicleCosts } from "@/components/vehicles/vehicle-costs";
import { CopyVinButton } from "@/components/vehicles/copy-vin-button";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";

export const dynamic = "force-dynamic";

const statusFa: Record<string, string> = {
  RECEIVED_IN_DUBAI: "Ø¯Ø±ÛŒØ§ÙØªâ€ŒØ´Ø¯Ù‡ Ø¯Ø± Ø¯Ø¨ÛŒ", LOADED_ON_VESSEL: "Ø¨Ø§Ø±Ú¯ÛŒØ±ÛŒ Ø±ÙˆÛŒ Ø´Ù†Ø§ÙˆØ±", AT_SEA: "Ø¯Ø± Ù…Ø³ÛŒØ± Ø¯Ø±ÛŒØ§ÛŒÛŒ",
  UNLOADED_AT_LENGEH: "ØªØ®Ù„ÛŒÙ‡â€ŒØ´Ø¯Ù‡ Ø¯Ø± Ø¨Ù†Ø¯Ø± Ù„Ù†Ú¯Ù‡", WAITING_FOR_CARRIER: "Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø± Ø­Ù…Ù„ Ø²Ù…ÛŒÙ†ÛŒ",
  IN_TRANSIT_TO_DESTINATION: "Ø¯Ø± Ù…Ø³ÛŒØ± Ù…Ù‚ØµØ¯", ARRIVED_BEHIND_FENCE: "Ø±Ø³ÛŒØ¯Ù‡ Ù¾Ø´Øª Ú¯Ù…Ø±Ú©",
  IN_CLEARANCE: "Ø¯Ø± Ø­Ø§Ù„ ØªØ±Ø®ÛŒØµ", CLEARED: "ØªØ±Ø®ÛŒØµâ€ŒØ´Ø¯Ù‡",
};
const instant = (value: Date) => new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Tehran", calendar: "persian" }).format(value);
const operationalDate = (value: Date) => new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeZone: "UTC", calendar: "persian" }).format(new Date(`${value.toISOString().slice(0, 10)}T12:00:00Z`));
const panel = "grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";

export default async function VehicleDetailsPage({ params }: PageProps<"/vehicles/[id]">) {
  await requireAuth();
  const { id } = await params;
  if (!/^[a-zA-Z0-9_-]{1,40}$/.test(id)) notFound();
  let vehicle;
  try { vehicle = await vehicleService.get(id); }
  catch { return <main className="mx-auto max-w-7xl p-4 sm:p-8" dir="rtl"><Card role="alert"><h1 className="text-xl font-bold">Ø¯Ø±ÛŒØ§ÙØª Ø§Ø·Ù„Ø§Ø¹Ø§Øª Ù†Ø§Ù…ÙˆÙÙ‚ Ø¨ÙˆØ¯</h1><p className="mt-2 text-sm text-slate-600">Ø§ØªØµØ§Ù„ Ù¾Ø§ÛŒÚ¯Ø§Ù‡ Ø¯Ø§Ø¯Ù‡ Ø±Ø§ Ø¨Ø±Ø±Ø³ÛŒ Ú©Ù†ÛŒØ¯.</p></Card></main>; }
  if (!vehicle) notFound();
  const currentCase = vehicle.shipmentCases.find(item => item.lifecycle === "OPEN");
  const currentRelationship = vehicle.customerRelationships.find(item => !item.endedAt);

  return <main className="mx-auto grid max-w-7xl gap-5 p-4 sm:p-6 lg:p-8" dir="rtl">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div className="grid gap-2"><p className="text-sm text-slate-500"><Link className="text-indigo-700 hover:underline" href="/vehicles">Ø®ÙˆØ¯Ø±ÙˆÙ‡Ø§</Link> / Ù¾Ø±ÙˆÙ†Ø¯Ù‡ Ø®ÙˆØ¯Ø±Ùˆ</p><h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{[vehicle.manufacturer, vehicle.model].filter(Boolean).join(" ") || "خودرو"}</h1><div className="flex flex-wrap items-center gap-3"><code className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800" dir="ltr">{vehicle.vin}</code><CopyVinButton vin={vehicle.vin}/>{currentCase&&<StatusBadge>{statusFa[currentCase.status]||currentCase.status}</StatusBadge>}</div></div><Link className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600" href="/vehicles">Ø¨Ø§Ø²Ú¯Ø´Øª Ø¨Ù‡ ÙÙ‡Ø±Ø³Øª</Link></header>
    <Card><h2 className="text-lg font-semibold text-slate-900">Ù…Ø´Ø®ØµØ§Øª Ø®ÙˆØ¯Ø±Ùˆ</h2><dl className="mt-1 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Detail label="Ø´Ù…Ø§Ø±Ù‡ Ø´Ø§Ø³ÛŒ (VIN)" value={vehicle.vin} ltr/><Detail label="Ø³Ø§Ø²Ù†Ø¯Ù‡ / Ø¨Ø±Ù†Ø¯" value={vehicle.manufacturer ?? "ثبت نشده"}/><Detail label="Ù…Ø¯Ù„" value={vehicle.model ?? "ثبت نشده"}/>
      <Detail label="Ø³Ø§Ù„ Ø³Ø§Ø®Øª" value={vehicle.modelYear?.toLocaleString("fa-IR") ?? "ثبت نشده"}/><Detail label="Ø±Ù†Ú¯ Ø¨Ø¯Ù†Ù‡" value={vehicle.exteriorColor || "Ø«Ø¨Øª Ù†Ø´Ø¯Ù‡"}/>
      <Detail label="ØªØ§Ø±ÛŒØ® Ø«Ø¨Øª" value={instant(vehicle.createdAt)}/><Detail label="Ø¢Ø®Ø±ÛŒÙ† Ø¨Ù‡â€ŒØ±ÙˆØ²Ø±Ø³Ø§Ù†ÛŒ" value={instant(vehicle.updatedAt)}/>
    </dl><div className="border-t border-slate-100 pt-4"><h3 className="text-sm font-semibold text-slate-700">ÛŒØ§Ø¯Ø¯Ø§Ø´Øª</h3><p className="mt-1 whitespace-pre-wrap text-sm leading-7 text-slate-600">{vehicle.notes || "ÛŒØ§Ø¯Ø¯Ø§Ø´ØªÛŒ Ø«Ø¨Øª Ù†Ø´Ø¯Ù‡ Ø§Ø³Øª."}</p></div></Card>
    <section className={panel}><CustomerRelationshipControl vehicleId={vehicle.id} current={currentRelationship?.customer ?? null}/><h3 className="text-base font-semibold text-slate-900">ØªØ§Ø±ÛŒØ®Ú†Ù‡ Ø§Ø±ØªØ¨Ø§Ø· Ø¨Ø§ Ù…Ø´ØªØ±ÛŒ</h3>{vehicle.customerRelationships.length ? <ol className="grid gap-3">{vehicle.customerRelationships.map(item=><li className="rounded-lg border border-slate-200 p-4" key={item.id}><p><Link className="font-semibold text-indigo-700 hover:underline" href={`/customers/${item.customer.id}`}>{item.customer.displayName}</Link> Â· <span dir="ltr">{item.customer.phone}</span></p><p className="mt-1 text-sm leading-6 text-slate-600">{item.endedAt ? `Ù¾Ø§ÛŒØ§Ù†: ${instant(item.endedAt)}` : "Ø§Ø±ØªØ¨Ø§Ø· ÙØ¹Ù„ÛŒ"} Â· Ø´Ø±ÙˆØ¹: {instant(item.startedAt)} Â· Ø«Ø¨Øªâ€ŒÚ©Ù†Ù†Ø¯Ù‡: {item.createdBy.fullName}</p>{item.changeReason&&<p className="mt-1 text-sm text-slate-600">Ø¯Ù„ÛŒÙ„ ØªØºÛŒÛŒØ±: {item.changeReason}</p>}</li>)}</ol>:<p className="text-sm text-slate-500">Ø³Ø§Ø¨Ù‚Ù‡â€ŒØ§ÛŒ Ø«Ø¨Øª Ù†Ø´Ø¯Ù‡ Ø§Ø³Øª.</p>}</section>
    <section className={panel}><h2 className="text-lg font-semibold text-slate-900">Ù¾Ø±ÙˆÙ†Ø¯Ù‡â€ŒÙ‡Ø§ÛŒ Ø­Ù…Ù„ Ùˆ Ù¾ÛŒØ´Ø±ÙØª ØªØ±Ø®ÛŒØµ</h2>
      {currentCase ? <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-4 text-sm leading-7"><p>ÙˆØ¶Ø¹ÛŒØª ÙØ¹Ù„ÛŒ Ø­Ù…Ù„: <strong>{statusFa[currentCase.status] || currentCase.status}</strong> Â· Ú†Ø±Ø®Ù‡ Ù¾Ø±ÙˆÙ†Ø¯Ù‡: {currentCase.lifecycle === "OPEN" ? "Ø¨Ø§Ø²" : "Ø¨Ø³ØªÙ‡"} Â· Ù…Ø³Ø¦ÙˆÙ„ ØªØ±Ø®ÛŒØµ: {currentCase.clearanceResponsibility === "COMPANY" ? "Ø´Ø±Ú©Øª" : currentCase.clearanceResponsibility === "CUSTOMER" ? "Ù…Ø´ØªØ±ÛŒ" : "ØªØ¹ÛŒÛŒÙ†â€ŒÙ†Ø´Ø¯Ù‡"} Â· Ø²Ù…Ø§Ù† ØªØ®Ù…ÛŒÙ†ÛŒ: {currentCase.estimatedArrivalAt ? operationalDate(currentCase.estimatedArrivalAt) : "Ø«Ø¨Øªâ€ŒÙ†Ø´Ø¯Ù‡"} Â· Ù…Ø­Ù„ Ù¾Ø§Ø±Ú©: {currentCase.parkingHistory[0]?.newValue ?? "Ø«Ø¨Øªâ€ŒÙ†Ø´Ø¯Ù‡"} Â· ØªØ­ÙˆÛŒÙ„ Ù…Ø¯Ø§Ø±Ú©: {currentCase.handovers.length ? "Ø«Ø¨Øªâ€ŒØ´Ø¯Ù‡" : "Ø«Ø¨Øªâ€ŒÙ†Ø´Ø¯Ù‡"} Â· <Link className="font-semibold text-indigo-700 hover:underline" href={`/shipments/${currentCase.id}`}>Ù…Ø´Ø§Ù‡Ø¯Ù‡ Ù¾Ø±ÙˆÙ†Ø¯Ù‡ ÙØ¹Ø§Ù„ Ùˆ ØªØ§Ø±ÛŒØ®Ú†Ù‡ Ø­Ù…Ù„</Link></p>
        {currentCase.transportLegs.map(leg => <p key={leg.id}>Ø­Ù…Ù„ {leg.endedAt ? "Ù¾Ø§ÛŒØ§Ù†â€ŒÛŒØ§ÙØªÙ‡" : "ÙØ¹Ù„ÛŒ"}: <Link className="font-semibold text-indigo-700 hover:underline" href={leg.seaAssignment ? `/voyages/${leg.seaAssignment.voyage.id}` : leg.roadAssignment ? `/carrier-trips/${leg.roadAssignment.trip.id}` : `/shipments/${currentCase.id}`}>{leg.seaAssignment?.voyage.identifier || leg.roadAssignment?.trip.destination || "Ù…Ø´Ø§Ù‡Ø¯Ù‡ Ø³Ø§Ø¨Ù‚Ù‡ Ø­Ù…Ù„"}</Link></p>)}</div> : <p className="text-sm text-slate-500">Ù¾Ø±ÙˆÙ†Ø¯Ù‡ ÙØ¹Ø§Ù„ÛŒ Ø«Ø¨Øª Ù†Ø´Ø¯Ù‡ Ø§Ø³Øª.</p>}
      <div className="grid gap-3">{vehicle.shipmentCases.map(item => <article className="rounded-lg border border-slate-200 p-4 text-sm leading-7" key={item.id}><Link className="font-semibold text-indigo-700 hover:underline" href={`/shipments/${item.id}`}>Ù¾Ø±ÙˆÙ†Ø¯Ù‡ {item.id}</Link> Â· {statusFa[item.status] || item.status} Â· {item.lifecycle === "OPEN" ? "Ø¨Ø§Ø²" : `Ø¨Ø³ØªÙ‡ Ø¯Ø± ${item.closedAt ? instant(item.closedAt) : ""}`} Â· Ù…Ø³Ø¦ÙˆÙ„ ØªØ±Ø®ÛŒØµ: {item.clearanceResponsibility === "COMPANY" ? "Ø´Ø±Ú©Øª" : item.clearanceResponsibility === "CUSTOMER" ? "Ù…Ø´ØªØ±ÛŒ" : "ØªØ¹ÛŒÛŒÙ†â€ŒÙ†Ø´Ø¯Ù‡"} Â· Ø²Ù…Ø§Ù† ØªØ®Ù…ÛŒÙ†ÛŒ: {item.estimatedArrivalAt ? operationalDate(item.estimatedArrivalAt) : "Ø«Ø¨Øªâ€ŒÙ†Ø´Ø¯Ù‡"} Â· Ù…Ø­Ù„ Ù¾Ø§Ø±Ú©: {item.parkingHistory[0]?.newValue ?? "Ø«Ø¨Øªâ€ŒÙ†Ø´Ø¯Ù‡"} Â· ØªØ­ÙˆÛŒÙ„ Ù…Ø¯Ø§Ø±Ú©: {item.handovers.length ? item.handovers[0].recipientName : "Ø«Ø¨Øªâ€ŒÙ†Ø´Ø¯Ù‡"}{item.clearanceProcess && <> Â· <Link className="font-semibold text-indigo-700 hover:underline" href={`/clearance/${item.clearanceProcess.id}`}>Ù¾ÛŒØ´Ø±ÙØª ØªØ±Ø®ÛŒØµ ({item.clearanceProcess.steps.filter(step=>step.completedAt).length.toLocaleString("fa-IR")} Ø§Ø² {item.clearanceProcess.steps.length.toLocaleString("fa-IR")})</Link></>}{item.status === "ARRIVED_BEHIND_FENCE" && item.lifecycle === "OPEN" && item.clearanceResponsibility === "COMPANY" && !item.clearanceProcess && <span> Â· <StartClearanceButton shipmentCaseId={item.id}/></span>}</article>)}</div>
    </section>
    <VehicleCosts vehicleId={vehicle.id}/>
  </main>;
}

function Detail({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) { return <div className="min-w-0"><dt className="text-xs font-medium text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm font-medium text-slate-900" dir={ltr ? "ltr" : undefined}>{value}</dd></div>; }
