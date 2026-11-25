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
  const parsed = vehicleSearchSchema.safeParse({ q: params.q ?? "", from: params.from ?? undefined, to: params.to ?? undefined, page: params.page ?? 1, pageSize: 10 });
  const search = parsed.success ? parsed.data : { q: "", page: 1, pageSize: 10 };
  let result;
  let failed = false;
  try { result = await vehicleService.search(search.q, search.page, search.pageSize, search.from, search.to); } catch { failed = true; }
  return <PageContainer>
    <PageHeader eyebrow="مدیریت اطلاعات" title="خودروها" description="ثبت و جست‌وجوی خودروهای وارداتی" actions={<VehicleCreateSheet />} />
    {failed ? <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-900" role="alert"><h2 className="font-semibold">دریافت اطلاعات ناموفق بود</h2><p className="mt-1 text-sm">لطفاً اتصال پایگاه داده را بررسی و دوباره تلاش کنید.</p></div> : result && <VehicleList result={result} query={search.q} canDelete={actor.role === "ADMIN"} />}
  </PageContainer>;
}
