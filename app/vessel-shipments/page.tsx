import { requireAuth } from "@/lib/auth";
import { query } from "@/lib/db";
import { formatPart } from "@/lib/vessels/part";
import { VesselPartControl } from "@/components/vessels/vessel-part-control";
import { VesselStatusControl } from "@/components/vessels/vessel-status-control";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizeSearchDigits } from "@/lib/vehicles/search";
import { normalizePartNumber } from "@/lib/vessels/part";

const labels: Record<string, string> = {
  PREPARING: "آماده‌سازی", LOADED_ON_VESSEL: "بارگیری‌شده", AT_SEA: "در مسیر دریایی",
  ARRIVED_AT_BANDAR_LENGEH: "رسیده به بندر لنگه",
};

type VesselRow = {
  id: string; vesselName: string; partNumber: string | null; status: string;
  assignments: Array<{ id: string; shipmentCase: { vehicle: { model: string | null; customerRelationships: Array<{ customer: { displayName: string } }> } } }>;
};

export default async function VesselShipmentsPage({searchParams}:{params:Promise<Record<string,string|undefined>>;searchParams:Promise<{q?:string;vesselName?:string;partNumber?:string;from?:string;to?:string}>}) {
  await requireAuth();
  const params=await searchParams;const values:unknown[]=[];const clauses:string[]=[];
  const q=normalizeSearchDigits(params.q??"").trim();const vesselName=params.vesselName?.trim();let partNumber:string|null=null;let invalidPart=false;
  if(params.partNumber?.trim())try{partNumber=normalizePartNumber(params.partNumber);}catch{invalidPart=true;}
  if(q){values.push(`%${q.replace(/[\\%_]/g,"\\$&")}%`);clauses.push(`(s.vessel_name ILIKE $${values.length} ESCAPE E'\\\\' OR s.part_number::text ILIKE $${values.length} ESCAPE E'\\\\')`);}
  if(vesselName){values.push(vesselName);clauses.push(`s.vessel_name=$${values.length}`);}
  if(partNumber){values.push(partNumber);clauses.push(`s.part_number=$${values.length}::bigint`);}if(invalidPart)clauses.push("false");
  if(params.from){values.push(params.from);clauses.push(`s.created_at >= $${values.length}::date`);}if(params.to){values.push(params.to);clauses.push(`s.created_at < ($${values.length}::date + interval '1 day')`);}
  const where=clauses.length?`WHERE ${clauses.join(" AND ")}`:"";
  const shipments = (await query<VesselRow>(`
    SELECT s.id,s.vessel_name AS "vesselName",s.part_number::text AS "partNumber",s.status,
      COALESCE(jsonb_agg(jsonb_build_object('id',a.id,'shipmentCase',jsonb_build_object('vehicle',jsonb_build_object(
        'model',v.model,'customerRelationships',CASE WHEN r.id IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object('customer',jsonb_build_object('displayName',c.display_name))) END
      )))) FILTER (WHERE a.id IS NOT NULL),'[]'::jsonb) AS assignments
    FROM vessel_shipments s LEFT JOIN vessel_shipment_case_assignments a ON a.vessel_shipment_id=s.id
    LEFT JOIN shipment_cases sc ON sc.id=a.shipment_case_id LEFT JOIN vehicles v ON v.id=sc.vehicle_id
    LEFT JOIN vehicle_customer_relationships r ON r.vehicle_id=v.id AND r.ended_at IS NULL
    LEFT JOIN customers c ON c.id=r.customer_id
    ${where} GROUP BY s.id ORDER BY s.created_at DESC LIMIT 100
  `,values)).rows;

  return <main className="grid gap-5" dir="rtl">
    <header><h1 className="text-2xl font-bold">محموله‌های شناور</h1><p className="mt-2 text-sm text-slate-600">وضعیت هر محموله و پارت آن را مدیریت کنید؛ تاریخچه هر خودرو جداگانه ثبت می‌شود.</p></header>
    <form method="get" className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2 lg:grid-cols-5"><label className="grid gap-1 text-sm">جست‌وجوی کشتی یا پارت<Input name="q" defaultValue={params.q}/></label><label className="grid gap-1 text-sm">نام کشتی<Input name="vesselName" defaultValue={params.vesselName}/></label><label className="grid gap-1 text-sm">پارت<Input name="partNumber" inputMode="numeric" defaultValue={params.partNumber}/></label><label className="grid gap-1 text-sm">از تاریخ<JalaliDatePicker name="from" defaultValue={params.from}/></label><label className="grid gap-1 text-sm">تا تاریخ<JalaliDatePicker name="to" defaultValue={params.to}/></label><div className="flex gap-2 sm:col-span-2 lg:col-span-5"><Button type="submit">اعمال فیلتر</Button><a className="inline-flex min-h-10 items-center px-3 text-sm" href="/vessel-shipments">پاک‌کردن</a></div></form>
    {shipments.length === 0 ? <p className="rounded-xl border bg-white p-5">هنوز محموله‌ای ثبت نشده است. ابتدا فهرست خودروها را وارد کنید.</p> : shipments.map(vessel => <section key={vessel.id} className="grid gap-4 rounded-xl border bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">{vessel.vesselName}</h2><p className="mt-1 text-sm text-slate-500">{labels[vessel.status] ?? "وضعیت نامشخص"} · {vessel.assignments.length} خودرو</p><p className="mt-1 text-sm"><span className="font-semibold">پارت:</span> {formatPart(vessel.partNumber)}</p></div><div className="flex flex-wrap items-center gap-2"><VesselPartControl id={vessel.id} partNumber={vessel.partNumber}/><VesselStatusControl id={vessel.id} status={vessel.status}/></div></div>
      <ul className="grid gap-2 sm:grid-cols-2">{vessel.assignments.map(a => <li key={a.id} className="rounded-lg bg-slate-50 p-3 text-sm"><span className="font-medium">{a.shipmentCase.vehicle.model ?? "خودرو"}</span><span className="ms-2 text-slate-600">{a.shipmentCase.vehicle.customerRelationships[0]?.customer.displayName ?? "بدون نام مشتری"}</span></li>)}</ul>
    </section>)}
  </main>;
}
