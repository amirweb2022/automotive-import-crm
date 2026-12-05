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
import { Input } from "@/components/ui/input";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import { formatPart } from "@/lib/vessels/part";
import Link from "next/link";

type Result = Omit<Awaited<ReturnType<typeof vehicleService.search>>, "items"> & { items: VehicleListItemDTO[] };
export function VehicleList({ result, query, canDelete = false, filters = {vesselName:"",partNumber:"",from:"",to:""} }: { result: Result; query: string; canDelete?: boolean; filters?:{vesselName:string;partNumber:string;from:string;to:string} }) {
  return <div className="grid gap-4">
    <Card className="grid gap-3">
      <div><label className="text-sm font-semibold text-slate-700" htmlFor="vehicle-search">جست‌وجوی خودرو</label><p className="mt-1 text-xs text-slate-500">شماره شاسی، سازنده یا مدل را وارد کنید.</p></div>
      <form action="/vehicles" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3"><SearchInput id="vehicle-search" name="q" defaultValue={query} placeholder="جست‌وجو با شاسی، خودرو، نام کشتی یا پارت"/><label className="grid gap-1 text-xs">نام کشتی<Input name="vesselName" defaultValue={filters.vesselName}/></label><label className="grid gap-1 text-xs">پارت<Input name="partNumber" dir="ltr" inputMode="numeric" defaultValue={filters.partNumber}/></label><label className="grid gap-1 text-xs">از تاریخ<JalaliDatePicker name="from" defaultValue={filters.from}/></label><label className="grid gap-1 text-xs">تا تاریخ<JalaliDatePicker name="to" defaultValue={filters.to}/></label><div className="flex gap-2"><Button type="submit" variant="secondary">اعمال فیلتر</Button><Link className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm" href="/vehicles">پاک‌کردن</Link></div></form>
    </Card>
    <p className="text-sm text-slate-600">تعداد خودروها: {result.total.toLocaleString("fa-IR")}</p>
    {result.items.length === 0 ? <EmptyState title={query ? "خودرویی پیدا نشد" : "هنوز خودرویی ثبت نشده است"} description={query ? "عبارت جست‌وجو را تغییر دهید." : "برای شروع، نخستین خودرو را ثبت کنید."} /> :
      <Table><TableHeader><TableRow><TableHead>شماره شاسی</TableHead><TableHead>سازنده</TableHead><TableHead>مدل</TableHead><TableHead>نام کشتی</TableHead><TableHead>پارت</TableHead><TableHead>سال ساخت</TableHead><TableHead>رنگ</TableHead><TableHead>عملیات</TableHead></TableRow></TableHeader><TableBody>{result.items.map((vehicle) => <TableRow key={vehicle.id}><TableCell dir="ltr"><code className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs">{vehicle.vin}</code></TableCell><TableCell>{vehicle.manufacturer ?? "—"}</TableCell><TableCell>{vehicle.model ?? "—"}</TableCell><TableCell>{vehicle.vesselName ?? "تعیین نشده"}</TableCell><TableCell>{formatPart(vehicle.partNumber)}</TableCell><TableCell dir="ltr">{formatManufacturingYear(vehicle.modelYear)}</TableCell><TableCell>{vehicle.exteriorColor || "—"}</TableCell><TableCell><RecordActions recordId={vehicle.id} viewHref={`/vehicles/${vehicle.id}`} viewLabel="مشاهده جزئیات" editAction={<VehicleEditDialog vehicle={vehicle}/> } deleteKind="vehicles" canDelete={canDelete}/></TableCell></TableRow>)}</TableBody></Table>}
    <Pagination page={result.page} totalPages={result.totalPages} href={(page) => `/vehicles?q=${encodeURIComponent(query)}&vesselName=${encodeURIComponent(filters.vesselName)}&partNumber=${encodeURIComponent(filters.partNumber)}&from=${filters.from}&to=${filters.to}&page=${page}`} />
  </div>;
}
