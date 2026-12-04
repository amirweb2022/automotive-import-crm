import type { vehicleService } from "@/lib/vehicles/service";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { RecordActions } from "@/components/ui/record-actions";
import { VehicleEditDialog } from "@/components/vehicles/vehicle-edit-dialog";
import { SearchInput } from "@/components/ui/search-input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatManufacturingYear } from "@/lib/vehicles/presentation";
import type { VehicleListItemDTO } from "@/lib/vehicles/dto";

type Result = Omit<Awaited<ReturnType<typeof vehicleService.search>>, "items"> & { items: VehicleListItemDTO[] };
export function VehicleList({ result, query, canDelete = false }: { result: Result; query: string; canDelete?: boolean }) {
  return <div className="grid gap-4">
    <Card className="grid gap-3">
      <div><label className="text-sm font-semibold text-slate-700" htmlFor="vehicle-search">جست‌وجوی خودرو</label><p className="mt-1 text-xs text-slate-500">شماره شاسی، سازنده یا مدل را وارد کنید.</p></div>
      <form action="/vehicles" className="flex flex-col gap-2 sm:flex-row"><SearchInput id="vehicle-search" name="q" defaultValue={query} placeholder="جست‌وجو با شماره شاسی یا مشخصات خودرو"/><Button type="submit" variant="secondary">جست‌وجو</Button></form>
    </Card>
    <p className="text-sm text-slate-600">تعداد خودروها: {result.total.toLocaleString("fa-IR")}</p>
    {result.items.length === 0 ? <EmptyState title={query ? "خودرویی پیدا نشد" : "هنوز خودرویی ثبت نشده است"} description={query ? "عبارت جست‌وجو را تغییر دهید." : "برای شروع، نخستین خودرو را ثبت کنید."} /> :
      <Table><TableHeader><TableRow><TableHead>شماره شاسی</TableHead><TableHead>سازنده</TableHead><TableHead>مدل</TableHead><TableHead>سال ساخت</TableHead><TableHead>رنگ</TableHead><TableHead>عملیات</TableHead></TableRow></TableHeader><TableBody>{result.items.map((vehicle) => <TableRow key={vehicle.id}><TableCell dir="ltr"><code className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs">{vehicle.vin}</code></TableCell><TableCell>{vehicle.manufacturer ?? "—"}</TableCell><TableCell>{vehicle.model ?? "—"}</TableCell><TableCell dir="ltr">{formatManufacturingYear(vehicle.modelYear)}</TableCell><TableCell>{vehicle.exteriorColor || "—"}</TableCell><TableCell><RecordActions recordId={vehicle.id} viewHref={`/vehicles/${vehicle.id}`} viewLabel="مشاهده جزئیات" editAction={<VehicleEditDialog vehicle={vehicle}/> } deleteKind="vehicles" canDelete={canDelete}/></TableCell></TableRow>)}</TableBody></Table>}
    <Pagination page={result.page} totalPages={result.totalPages} href={(page) => `/vehicles?q=${encodeURIComponent(query)}&page=${page}`} />
  </div>;
}
