import Link from "next/link";
import { notFound } from "next/navigation";
import { vehicleService } from "@/lib/vehicles/service";
import { requireAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function VehicleDetailsPage({ params }: PageProps<"/vehicles/[id]">) {
  await requireAuth();
  const { id } = await params;
  if (!/^[a-zA-Z0-9_-]{1,40}$/.test(id)) notFound();
  let vehicle;
  try { vehicle = await vehicleService.get(id); } catch { return <section className="vehicle-page"><div className="state-panel" role="alert"><h1>دریافت اطلاعات ناموفق بود</h1><p>اتصال پایگاه داده را بررسی کنید.</p></div></section>; }
  if (!vehicle) notFound();
  const date = (value: Date) => new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Tehran" }).format(value);
  return <section className="vehicle-page" dir="rtl"><div className="page-heading"><div><p className="eyebrow"><Link href="/vehicles">خودروها</Link> / جزئیات</p><h1>{vehicle.manufacturer} {vehicle.model}</h1><p className="subtitle" dir="ltr">{vehicle.vin}</p></div><Link className="secondary-button" href="/vehicles">بازگشت به فهرست</Link></div><article className="details-card"><h2>مشخصات خودرو</h2><dl className="details-grid"><Detail label="شماره شاسی (VIN)" value={vehicle.vin} ltr/><Detail label="سازنده / برند" value={vehicle.manufacturer}/><Detail label="مدل" value={vehicle.model}/><Detail label="سال ساخت" value={vehicle.modelYear.toLocaleString("fa-IR")}/><Detail label="رنگ بدنه" value={vehicle.exteriorColor || "ثبت نشده"}/><Detail label="تاریخ ثبت" value={date(vehicle.createdAt)}/><Detail label="آخرین به‌روزرسانی" value={date(vehicle.updatedAt)}/></dl><div className="notes-block"><h3>یادداشت</h3><p>{vehicle.notes || "یادداشتی ثبت نشده است."}</p></div></article></section>;
}

function Detail({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) { return <div><dt>{label}</dt><dd dir={ltr ? "ltr" : undefined}>{value}</dd></div>; }
