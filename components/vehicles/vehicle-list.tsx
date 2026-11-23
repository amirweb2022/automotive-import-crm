import Link from "next/link";
import type { vehicleService } from "@/lib/vehicles/service";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Result = Awaited<ReturnType<typeof vehicleService.search>>;
export function VehicleList({ result, query }: { result: Result; query: string }) {
  return <div className="grid gap-4">
    <Card className="grid gap-3">
      <div><label className="text-sm font-semibold text-slate-700" htmlFor="vehicle-search">جست‌وجوی خودرو</label><p className="mt-1 text-xs text-slate-500">شماره شاسی، سازنده یا مدل را وارد کنید.</p></div>
      <form action="/vehicles" className="flex flex-col gap-2 sm:flex-row"><SearchInput id="vehicle-search" name="q" defaultValue={query} placeholder="برای نمونه: تویوتا یا VIN"/><Button type="submit" variant="secondary">جست‌وجو</Button></form>
    </Card>
    <p className="text-sm text-slate-600">تعداد خودروها: {result.total.toLocaleString("fa-IR")}</p>
    {result.items.length === 0 ? <EmptyState title={query ? "خودرویی پیدا نشد" : "هنوز خودرویی ثبت نشده است"} description={query ? "عبارت جست‌وجو را تغییر دهید." : "برای شروع، نخستین خودرو را ثبت کنید."} /> :
      <Table><TableHeader><TableRow><TableHead>شماره شاسی (VIN)</TableHead><TableHead>سازنده</TableHead><TableHead>مدل</TableHead><TableHead>سال ساخت</TableHead><TableHead>رنگ</TableHead><TableHead><span className="sr-only">جزئیات</span></TableHead></TableRow></TableHeader><TableBody>{result.items.map((vehicle) => <TableRow key={vehicle.id}><TableCell dir="ltr"><code className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs">{vehicle.vin}</code></TableCell><TableCell>{vehicle.manufacturer}</TableCell><TableCell>{vehicle.model}</TableCell><TableCell>{vehicle.modelYear.toLocaleString("fa-IR")}</TableCell><TableCell>{vehicle.exteriorColor || "—"}</TableCell><TableCell><Link className="font-semibold text-indigo-700 underline-offset-4 hover:underline" href={`/vehicles/${vehicle.id}`}>مشاهده جزئیات <span aria-hidden="true">←</span></Link></TableCell></TableRow>)}</TableBody></Table>}
    <Pagination page={result.page} totalPages={result.totalPages} href={(page) => `/vehicles?q=${encodeURIComponent(query)}&page=${page}`} />
  </div>;
}
