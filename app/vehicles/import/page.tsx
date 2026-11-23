import { requireAuth } from "@/lib/auth";
import { VehicleImport } from "@/components/vehicles/vehicle-import";

export default async function VehicleImportPage() {
  await requireAuth();
  return <main className="mx-auto grid max-w-7xl gap-5 p-4 sm:p-6 lg:p-8" dir="rtl"><header><p className="text-sm font-medium text-indigo-700">مدیریت اطلاعات</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">ورود گروهی خودروها</h1><p className="mt-2 text-sm leading-7 text-slate-600">الگوی رسمی را دریافت کنید، فایل را بارگذاری و ردیف‌ها را بررسی کنید؛ سپس ورود موارد معتبر را تأیید کنید.</p></header><VehicleImport /></main>;
}
