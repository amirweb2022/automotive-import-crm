import Link from "next/link";
import { VehicleForm } from "@/components/vehicles/vehicle-form";
import { requireAuth } from "@/lib/auth";

export default async function NewVehiclePage() {
  await requireAuth();
  return <main className="mx-auto grid max-w-4xl gap-5 p-4 sm:p-6 lg:p-8" dir="rtl"><header><p className="text-sm text-slate-500"><Link className="text-indigo-700 hover:underline" href="/vehicles">خودروها</Link> / ثبت</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">ثبت خودروی جدید</h1><p className="mt-2 text-sm text-slate-600">اطلاعات پایه خودرو را وارد کنید.</p></header><VehicleForm /></main>;
}
