import { getCurrentEmployee } from "@/lib/auth";
import { costService } from "@/lib/costs/service";
import { costErrorResponse } from "@/lib/costs/http";

function cell(value: unknown) {
  const text = String(value ?? "");
  const safe = /^[=+@\-\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

const paymentStatusLabels: Record<string, string> = {
  UNPAID: "پرداخت‌نشده",
  PARTIALLY_PAID: "پرداخت ناقص",
  PAID: "پرداخت‌شده",
};

export async function GET(_: Request, { params }: RouteContext<"/api/vehicles/[id]/costs/export">) {
  if (!await getCurrentEmployee()) {
    return Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 });
  }

  try {
    const data = await costService.list((await params).id);
    const headers = ["شماره شاسی", "دسته هزینه", "شرح", "ارز", "مبلغ هزینه", "مبلغ پرداخت‌شده", "مانده", "وضعیت پرداخت", "تاریخ هزینه", "تاریخ پرداخت‌ها"];
    const rows = data.costs.map(cost => [
      data.vehicle.vin,
      cost.category.name,
      cost.description,
      cost.currency,
      cost.amount.toString(),
      cost.paidAmount.toString(),
      cost.outstandingAmount.toString(),
      paymentStatusLabels[cost.paymentStatus] ?? "نامشخص",
      new Date(cost.incurredAt).toISOString().slice(0, 10),
      cost.payments.map(payment => payment.paidAt.toISOString().slice(0, 10)).join("؛ "),
    ]);
    const csv = "\uFEFF" + [headers, ...rows].map(row => row.map(cell).join(",")).join("\r\n");
    return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": "attachment; filename=vehicle-costs.csv", "cache-control": "no-store" } });
  } catch (error) {
    return costErrorResponse(error);
  }
}
