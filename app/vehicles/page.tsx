import Link from "next/link";
import { vehicleService } from "@/lib/vehicles/service";
import { vehicleSearchSchema } from "@/lib/vehicles/validation";
import { VehicleList } from "@/components/vehicles/vehicle-list";
import { requireAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function VehiclesPage({ searchParams }: PageProps<"/vehicles">) {
  await requireAuth();
  const params = await searchParams;
  const parsed = vehicleSearchSchema.safeParse({ q: params.q ?? "", page: params.page ?? 1, pageSize: 10 });
  const search = parsed.success ? parsed.data : { q: "", page: 1, pageSize: 10 };
  let result;
  let failed = false;
  try { result = await vehicleService.search(search.q, search.page, search.pageSize); } catch { failed = true; }
  return <section className="vehicle-page" dir="rtl">
    <div className="page-heading"><div><p className="eyebrow">مدیریت اطلاعات</p><h1>خودروها</h1><p className="subtitle">ثبت و جست‌وجوی خودروهای وارداتی</p></div><Link className="primary-button" href="/vehicles/new">ثبت خودروی جدید</Link></div>
    {failed ? <div className="state-panel" role="alert"><h2>دریافت اطلاعات ناموفق بود</h2><p>لطفاً اتصال پایگاه داده را بررسی و دوباره تلاش کنید.</p></div> : result && <VehicleList result={result} query={search.q} />}
  </section>;
}
