import Link from "next/link";
import { vehicleService } from "@/lib/vehicles/service";
import { vehicleSearchSchema } from "@/lib/vehicles/validation";
import { VehicleList } from "@/components/vehicles/vehicle-list";
import { requireAuth } from "@/lib/auth";
import { VehicleCreateSheet } from "@/components/vehicles/vehicle-create-sheet";
import { PageContainer, PageHeader } from "@/components/ui/page-header";

export const dynamic = "force-dynamic";

export default async function VehiclesPage({ searchParams }: PageProps<"/vehicles">) {
  const actor = await requireAuth();
  const params = await searchParams;
  const parsed = vehicleSearchSchema.safeParse({ q: params.q ?? "", from: params.from ?? undefined, to: params.to ?? undefined, vesselName: params.vesselName ?? undefined, partNumber: params.partNumber ?? undefined, page: params.page ?? 1, pageSize: 10 });
  const search = parsed.success ? parsed.data : { q: "", page: 1, pageSize: 10 };
  let result;
  let failed = false;
  try { result = await vehicleService.search(search.q, search.page, search.pageSize, search.from, search.to, { vesselName: search.vesselName, partNumber: search.partNumber }); } catch { failed = true; }
  return <PageContainer>
    <PageHeader eyebrow="مدیریت اطلاعات" title="خودروها" description="ثبت و جست‌وجوی خودروهای وارداتی" actions={<div className="flex flex-wrap gap-2"><Link className="inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200" href="/vehicles/import">ورود گروهی از اکسل</Link><VehicleCreateSheet /></div>} />
    {failed ? <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-900" role="alert"><h2 className="font-semibold">دریافت اطلاعات ناموفق بود</h2><p className="mt-1 text-sm">لطفاً اتصال پایگاه داده را بررسی و دوباره تلاش کنید.</p></div> : result && <VehicleList result={result} query={search.q} canDelete={actor.role === "ADMIN"} filters={{ vesselName: search.vesselName ?? "", partNumber: search.partNumber ?? "", from: search.from ?? "", to: search.to ?? "" }} />}
  </PageContainer>;
}
