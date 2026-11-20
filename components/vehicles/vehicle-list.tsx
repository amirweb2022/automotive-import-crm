import Link from "next/link";
import type { vehicleService } from "@/lib/vehicles/service";

type Result = Awaited<ReturnType<typeof vehicleService.search>>;
export function VehicleList({ result, query }: { result: Result; query: string }) {
  return <>
    <form className="search-form" action="/vehicles"><label htmlFor="vehicle-search">جست‌وجو بر اساس شماره شاسی، سازنده یا مدل</label><div><input id="vehicle-search" name="q" defaultValue={query} placeholder="برای نمونه: تویوتا یا VIN"/><button className="secondary-button">جست‌وجو</button></div></form>
    <p className="result-count">تعداد خودروها: {result.total.toLocaleString("fa-IR")}</p>
    {result.items.length === 0 ? <div className="state-panel"><h2>{query ? "خودرویی پیدا نشد" : "هنوز خودرویی ثبت نشده است"}</h2><p>{query ? "عبارت جست‌وجو را تغییر دهید." : "برای شروع، نخستین خودرو را ثبت کنید."}</p></div> : <>
      <div className="table-wrap"><table><thead><tr><th>شماره شاسی (VIN)</th><th>سازنده</th><th>مدل</th><th>سال ساخت</th><th>رنگ</th><th><span className="sr-only">جزئیات</span></th></tr></thead><tbody>{result.items.map((vehicle) => <tr key={vehicle.id}><td dir="ltr">{vehicle.vin}</td><td>{vehicle.manufacturer}</td><td>{vehicle.model}</td><td>{vehicle.modelYear.toLocaleString("fa-IR")}</td><td>{vehicle.exteriorColor || "—"}</td><td><Link className="text-link" href={`/vehicles/${vehicle.id}`}>مشاهده جزئیات</Link></td></tr>)}</tbody></table></div>
      <nav className="pagination" aria-label="صفحه‌بندی"><span>صفحه {result.page.toLocaleString("fa-IR")} از {Math.max(result.totalPages, 1).toLocaleString("fa-IR")}</span><div>{result.page > 1 && <Link className="secondary-button" href={`/vehicles?q=${encodeURIComponent(query)}&page=${result.page - 1}`}>قبلی</Link>}{result.page < result.totalPages && <Link className="secondary-button" href={`/vehicles?q=${encodeURIComponent(query)}&page=${result.page + 1}`}>بعدی</Link>}</div></nav>
    </>}
  </>;
}
