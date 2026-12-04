import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { VesselStatusControl } from "@/components/vessels/vessel-status-control";

const labels:Record<string,string>={PREPARING:"آماده‌سازی",LOADED_ON_VESSEL:"بارگیری‌شده",AT_SEA:"در مسیر دریایی",ARRIVED_AT_BANDAR_LENGEH:"رسیده به بندر لنگه"};
export default async function VesselShipmentsPage(){
 await requireAuth();
 const shipments=await prisma.vesselShipment.findMany({
  orderBy:{createdAt:"desc"},take:100,
  include:{assignments:{include:{shipmentCase:{include:{vehicle:{include:{customerRelationships:{where:{endedAt:null},take:1,include:{customer:{select:{displayName:true}}}}}}}}}}},
 });
 return <main className="grid gap-5" dir="rtl"><header><h1 className="text-2xl font-bold">محموله‌های شناور</h1><p className="mt-2 text-sm text-slate-600">وضعیت هر محموله را یک‌جا به‌روزرسانی کنید؛ تاریخچه هر خودرو جداگانه ثبت می‌شود.</p></header>{shipments.length===0?<p className="rounded-xl border bg-white p-5">هنوز محموله‌ای ثبت نشده است. ابتدا فهرست فارسی خودروها را وارد کنید.</p>:shipments.map(vessel=><section key={vessel.id} className="grid gap-4 rounded-xl border bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">{vessel.vesselName}</h2><p className="mt-1 text-sm text-slate-500">{labels[vessel.status]??"وضعیت نامشخص"} · {vessel.assignments.length} خودرو</p></div><VesselStatusControl id={vessel.id} status={vessel.status}/></div><ul className="grid gap-2 sm:grid-cols-2">{vessel.assignments.map(a=><li key={a.id} className="rounded-lg bg-slate-50 p-3 text-sm"><span className="font-medium">{a.shipmentCase.vehicle.model??"خودرو"}</span><span className="ms-2 text-slate-600">{a.shipmentCase.vehicle.customerRelationships[0]?.customer.displayName??"بدون نام مشتری"}</span></li>)}</ul></section>)}</main>;
}
