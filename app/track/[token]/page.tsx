import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { shipmentStatusLabel } from "@/lib/transport/presentation";
import { Prisma } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

export default async function CustomerTrackingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const customer = await prisma.customer.findUnique({
    where: { trackingToken: token },
    select: {
      displayName: true,
      relationships: {
        where: { endedAt: null },
        select: {
          vehicle: {
            select: {
              identifier: true,
              manufacturer: true,
              model: true,
              modelYear: true,
              shipmentCases: {
                where: { lifecycle: "OPEN" },
                orderBy: { createdAt: "desc" },
                take: 1,
                select: {
                  status: true,
                  statusHistory: { orderBy: { occurredAt: "desc" }, take: 1, select: { occurredAt: true } },
                },
              },
              costs: { select: { amount: true, payments: { select: { amount: true } } } },
            },
          },
        },
      },
    },
  });
  if (!customer) notFound();

  const vehicles = customer.relationships.flatMap(({ vehicle }) => {
    const shipment = vehicle.shipmentCases[0];
    if (!shipment) return [];
    const fullyPaid = vehicle.costs.every((cost) =>
      cost.payments.reduce((total, payment) => total.add(payment.amount), new Prisma.Decimal(0)).greaterThanOrEqualTo(cost.amount)
    );
    if (["ARRIVED_BEHIND_FENCE", "IN_CLEARANCE", "CLEARED"].includes(shipment.status) && fullyPaid) return [];
    return [{ vehicle, shipment }];
  });

  return (
    <main dir="rtl" lang="fa" className="mx-auto min-h-screen max-w-3xl p-6">
      <h1 className="text-2xl font-bold">پیگیری خودروهای {customer.displayName}</h1>
      {vehicles.length === 0 ? (
        <p className="mt-8 rounded-xl border p-5">در حال حاضر خودرویی برای نمایش وجود ندارد.</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {vehicles.map(({ vehicle, shipment }) => (
            <li key={vehicle.identifier} className="rounded-xl border p-5">
              <h2 className="font-semibold">{[vehicle.manufacturer, vehicle.model, vehicle.modelYear].filter(Boolean).join(" ") || "خودرو"}</h2>
              <p className="mt-2">وضعیت: {shipmentStatusLabel(shipment.status)}</p>
              <p className="mt-1 text-sm">آخرین به‌روزرسانی: {shipment.statusHistory[0]?.occurredAt.toLocaleDateString("fa-IR") ?? "—"}</p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
