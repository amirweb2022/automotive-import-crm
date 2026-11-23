import { vehicleService } from "@/lib/vehicles/service";
import { vehicleSearchSchema } from "@/lib/vehicles/validation";
import { VehicleList } from "@/components/vehicles/vehicle-list";
import { requireAuth } from "@/lib/auth";
import { VehicleCreateSheet } from "@/components/vehicles/vehicle-create-sheet";

export const dynamic = "force-dynamic";

export default async function VehiclesPage({ searchParams }: PageProps<"/vehicles">) {
  await requireAuth();
  const params = await searchParams;
  const parsed = vehicleSearchSchema.safeParse({ q: params.q ?? "", page: params.page ?? 1, pageSize: 10 });
  const search = parsed.success ? parsed.data : { q: "", page: 1, pageSize: 10 };
  let result;
  let failed = false;
  try { result = await vehicleService.search(search.q, search.page, search.pageSize); } catch { failed = true; }
  return <section dir="rtl" className="mx-auto grid w-full max-w-7xl gap-6 px-1">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5"><div><p className="mb-1 text-xs font-semibold text-indigo-700">مدیریت اطلاعات</p><h1 className="text-2xl font-bold tracking-tight text-slate-950">خودروها</h1><p className="mt-2 text-sm text-slate-500">ثبت و جست‌وجوی خودروهای وارداتی</p></div><VehicleCreateSheet /></header>
    {failed ? <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-900" role="alert"><h2 className="font-semibold">دریافت اطلاعات ناموفق بود</h2><p className="mt-1 text-sm">لطفاً اتصال پایگاه داده را بررسی و دوباره تلاش کنید.</p></div> : result && <VehicleList result={result} query={search.q} />}
  </section>;
}
