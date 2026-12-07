import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { customerService } from "@/lib/customers/service";
import { CustomerEditSheet } from "@/components/customers/customer-edit-sheet";
import { CustomerBulkStatus, type CustomerStatusVehicle } from "@/components/customers/customer-bulk-status";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { TrackingLinkCopy } from "@/components/customers/tracking-link-copy";

function Detail({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return <div className="min-w-0"><dt className="text-xs font-medium text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm font-medium text-slate-900" dir={ltr ? "ltr" : undefined}>{value}</dd></div>;
}

export default async function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  await requireAuth();
  const { id } = await params;
  const customer = await customerService.get(id);
  if (!customer) notFound();
  const active = customer.relationships.filter((relationship) => !relationship.endedAt).length;
  const vehicles: CustomerStatusVehicle[] = customer.relationships.map((relationship) => {
    const shipment = relationship.vehicle.shipmentCases[0];
    const eligible = !relationship.endedAt && shipment?.lifecycle === "OPEN";
    return {
      id: relationship.vehicle.id,
      identifier: relationship.vehicle.identifier,
      vin: relationship.vehicle.vin,
      manufacturer: relationship.vehicle.manufacturer,
      model: relationship.vehicle.model,
      caseIdentifier: shipment?.identifier ?? null,
      status: shipment?.status ?? null,
      eligible,
      relationshipEnded: Boolean(relationship.endedAt),
      vesselName: shipment?.vesselName ?? null,
      partNumber: shipment?.partNumber ?? null,
      clearanceSummary: shipment?.clearanceProcess ? shipment.clearanceProcess.completedAt ? "ترخیص تکمیل‌شده" : "ترخیص در حال انجام" : null,
    };
  });

  return <main className="mx-auto grid max-w-7xl gap-5 p-4 sm:p-6 lg:p-8" dir="rtl">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
      <div className="grid gap-2"><p className="text-sm text-slate-500"><Link className="text-indigo-700 hover:underline" href="/customers">مشتریان</Link> / پرونده مشتری</p><h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{customer.displayName}</h1><div className="flex flex-wrap items-center gap-3"><StatusBadge tone="active">{customer.type === "COMPANY" ? "شرکت" : "شخص حقیقی"}</StatusBadge><span className="text-sm text-slate-600" dir="ltr">{customer.phone || "ثبت نشده"}</span></div></div>
      <div className="flex flex-wrap gap-2"><Link className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600" href="/customers">بازگشت به فهرست</Link><CustomerEditSheet customer={customer}/></div>
    </header>
    <section className="grid gap-3 sm:grid-cols-3">{[["خودروهای مرتبط در سوابق", customer.relationships.length], ["ارتباط‌های فعال", active], ["نوع پرونده", customer.type === "COMPANY" ? "شرکت" : "شخص حقیقی"]].map(([label, value]) => <Card className="grid gap-2" key={String(label)}><span className="text-sm text-slate-500">{label}</span><strong className="text-2xl font-bold text-slate-900">{typeof value === "number" ? value.toLocaleString("fa-IR") : value}</strong></Card>)}</section>
    <Card><h2 className="text-lg font-semibold text-slate-900">اطلاعات تماس و شناسایی</h2><dl className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"><Detail label="نوع مشتری" value={customer.type === "COMPANY" ? "شرکت" : "شخص حقیقی"}/><Detail label="شماره تماس" value={customer.phone || "ثبت نشده"} ltr/><Detail label="تماس جایگزین" value={customer.alternatePhone || "ثبت نشده"} ltr/><Detail label="شناسه ملی / کد ملی" value={customer.nationalId || "ثبت نشده"} ltr/>{customer.type === "COMPANY" && <><Detail label="شماره ثبت" value={customer.registrationNumber || "ثبت نشده"} ltr/><Detail label="شخص رابط" value={customer.contactPerson || "ثبت نشده"}/></>}</dl><TrackingLinkCopy token={customer.trackingToken}/><div className="mt-5 border-t border-slate-100 pt-4"><h3 className="text-sm font-semibold text-slate-700">یادداشت پرونده</h3><p className="mt-1 whitespace-pre-wrap text-sm leading-7 text-slate-600">{customer.notes || "یادداشتی ثبت نشده است."}</p></div></Card>
    <Card><div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-slate-900">خودروهای مرتبط</h2><p className="mt-1 text-sm text-slate-500">ارتباط فعلی و سوابق قبلی این مشتری</p></div><StatusBadge>{customer.relationships.length.toLocaleString("fa-IR")} مورد</StatusBadge></div>
      {customer.relationships.length === 0 ? <EmptyState className="mt-4" title="خودروی مرتبطی ثبت نشده است" description="با اختصاص مشتری از پرونده خودرو، ارتباط در این بخش نمایش داده می‌شود."/> : <div className="mt-4"> <CustomerBulkStatus customerId={customer.id} vehicles={vehicles}/></div>}
    </Card>
  </main>;
}
