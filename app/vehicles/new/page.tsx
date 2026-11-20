import Link from "next/link";
import { VehicleForm } from "@/components/vehicles/vehicle-form";
import { requireAuth } from "@/lib/auth";

export default async function NewVehiclePage() {
  await requireAuth();
  return <section className="vehicle-page" dir="rtl"><div className="page-heading"><div><p className="eyebrow"><Link href="/vehicles">خودروها</Link> / ثبت</p><h1>ثبت خودروی جدید</h1><p className="subtitle">اطلاعات پایه خودرو را وارد کنید.</p></div></div><VehicleForm /></section>;
}
