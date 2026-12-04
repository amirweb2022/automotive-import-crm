import { requireAuth } from "@/lib/auth";
import { query } from "@/lib/db";
import { VesselStatusControl } from "@/components/vessels/vessel-status-control";

const labels:Record<string,string>={PREPARING:"آماده‌سازی",LOADED_ON_VESSEL:"بارگیری‌شده",AT_SEA:"در مسیر دریایی",ARRIVED_AT_BANDAR_LENGEH:"رسیده به بندر لنگه"};
export default async function VesselShipmentsPage(){
 await requireAuth();
 const shipments=(await query<{id:string;vesselName:string;status:string;assignments:Array<{id:string;shipmentCase:{vehicle:{model:string|null;customerRelationships:Array<{customer:{displayName:string}}>}}}>}>(
  `SELECT s.id,s.vessel_name AS "vesselName",s.status,
   COALESCE(jsonb_agg(jsonb_build_object('id',a.id,'shipmentCase',jsonb_build_object('vehicle',jsonb_build_object(
     'model',v.model,'customerRelationships',CASE WHEN r.id IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object('customer',jsonb_build_object('displayName',c.display_name))) END
   )))) FILTER (WHERE a.id IS NOT NULL),'[]'::jsonb) AS assignments
   FROM vessel_shipments s LEFT JOIN vessel_shipment_case_assignments a ON a.vessel_shipment_id=s.id
   LEFT JOIN shipment_cases sc ON sc.id=a.shipment_case_id LEFT JOIN vehicles v ON v.id=sc.vehicle_id
   LEFT JOIN vehicle_customer_relationships r ON r.vehicle_id=v.id AND r.ended_at IS NULL
   LEFT JOIN customers c ON c.id=r.customer_id
   GROUP BY s.id ORDER BY s.created_at DESC LIMIT 100`)).rows;
 return <main className="grid gap-5" dir="rtl"><header><h1 className="text-2xl font-bold">محموله‌های شناور</h1><p className="mt-2 text-sm text-slate-600">وضعیت هر محموله را یک‌جا به‌روزرسانی کنید؛ تاریخچه هر خودرو جداگانه ثبت می‌شود.</p></header>{shipments.length===0?<p className="rounded-xl border bg-white p-5">هنوز محموله‌ای ثبت نشده است. ابتدا فهرست فارسی خودروها را وارد کنید.</p>:shipments.map(vessel=><section key={vessel.id} className="grid gap-4 rounded-xl border bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">{vessel.vesselName}</h2><p className="mt-1 text-sm text-slate-500">{labels[vessel.status]??"وضعیت نامشخص"} · {vessel.assignments.length} خودرو</p></div><VesselStatusControl id={vessel.id} status={vessel.status}/></div><ul className="grid gap-2 sm:grid-cols-2">{vessel.assignments.map(a=><li key={a.id} className="rounded-lg bg-slate-50 p-3 text-sm"><span className="font-medium">{a.shipmentCase.vehicle.model??"خودرو"}</span><span className="ms-2 text-slate-600">{a.shipmentCase.vehicle.customerRelationships[0]?.customer.displayName??"بدون نام مشتری"}</span></li>)}</ul></section>)}</main>;
}
