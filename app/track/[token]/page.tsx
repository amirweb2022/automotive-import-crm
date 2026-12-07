import { notFound } from "next/navigation";
import { getCustomerTracking } from "@/lib/customers/tracking";
import { shipmentStatusLabel } from "@/lib/transport/presentation";

export const dynamic = "force-dynamic";

export default async function CustomerTrackingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const customer = await getCustomerTracking(token);
  if (!customer) notFound();

  const vehicles = customer.relationships.flatMap(({ vehicle }) => {
    const shipment = vehicle.shipmentCases[0];
    if (!shipment) return [];
    return [{ vehicle, shipment }];
  });

  return (
    <main dir="rtl" lang="fa" className="mx-auto min-h-screen max-w-4xl px-4 py-8 text-slate-900 sm:px-6 sm:py-12">
      <header className="mb-8 border-b border-slate-200 pb-6">
        <p className="text-sm font-semibold text-indigo-700">پیگیری محموله</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">خودروهای {customer.displayName}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">آخرین وضعیت ثبت‌شده برای خودروهای شما</p>
      </header>
      {vehicles.length === 0 ? (
        <p className="mt-8 rounded-xl border p-5">در حال حاضر خودرویی برای نمایش وجود ندارد.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {vehicles.map(({ vehicle, shipment }) => (
            <li key={`${vehicle.identifier}-${shipment.identifier}`} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><h2 className="text-lg font-bold">{[vehicle.manufacturer, vehicle.model, vehicle.modelYear].filter(Boolean).join(" ") || "خودرو"}</h2><p className="mt-1 text-sm text-slate-500">شناسه خودرو: {vehicle.identifier}</p></div>
                <span className="shrink-0 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">{shipmentStatusLabel(shipment.status)}</span>
              </div>
              <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4 text-sm">
                <div className="flex flex-wrap justify-between gap-2"><dt className="text-slate-500">شماره شاسی</dt><dd className="max-w-full break-all whitespace-pre-wrap font-medium" dir="ltr">{vehicle.vin === null || vehicle.vin === "" ? "ثبت نشده" : vehicle.vin}</dd></div>
                <div className="flex flex-wrap justify-between gap-2"><dt className="text-slate-500">آخرین به‌روزرسانی</dt><dd className="font-medium">{shipment.statusHistory[0]?.occurredAt.toLocaleDateString("fa-IR") ?? "—"}</dd></div>
                <div className="flex flex-wrap justify-between gap-2"><dt className="text-slate-500">محل پارک</dt><dd className="font-medium">{shipment.parkingHistory[0]?.newValue ?? "محل پارک هنوز مشخص نشده است"}</dd></div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
