import { requireAuth } from "@/lib/auth";
import { VehicleImport } from "@/components/vehicles/vehicle-import";
export default async function VehicleImportPage() { await requireAuth(); return <section className="vehicle-page" dir="rtl"><div className="page-heading"><div><p className="eyebrow">مدیریت اطلاعات</p><h1>ورود گروهی خودروها</h1><p className="subtitle">بارگذاری، بررسی ردیف‌ها و تأیید نهایی</p></div></div><VehicleImport /></section>; }
