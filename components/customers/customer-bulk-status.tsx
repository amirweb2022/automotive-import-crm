"use client";
import { useState } from "react";
import { shipmentStatusLabels } from "@/lib/transport/presentation";
import { shipmentStatusSequence } from "@/lib/transport/status-transition";
export function CustomerBulkStatus({ customerId }: { customerId: string }) {
 const [status,setStatus]=useState("LOADED_ON_VESSEL"); const [result,setResult]=useState(""); const [busy,setBusy]=useState(false);
 async function submit(){setBusy(true);setResult("");try{const response=await fetch(`/api/customers/${customerId}/status`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({status})});const body=await response.json();if(!response.ok)throw new Error(body.error?.message??"به‌روزرسانی انجام نشد");setResult(`به‌روزرسانی شد: ${body.data.updated.length}، نیازمند بررسی: ${body.data.skipped.length}`);window.location.reload();}catch(error){setResult(error instanceof Error?error.message:"خطا در به‌روزرسانی");}finally{setBusy(false);}}
 return <div className="mt-4 flex flex-wrap items-center gap-2" dir="rtl"><label className="text-sm">تغییر وضعیت همه خودروهای واجد شرایط<select className="ms-2 min-h-10 rounded-lg border px-2" value={status} onChange={event=>setStatus(event.target.value)}>{shipmentStatusSequence.map(option=><option key={option} value={option}>{shipmentStatusLabels[option]}</option>)}</select></label><button type="button" disabled={busy} onClick={()=>void submit()} className="min-h-10 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white">{busy?"در حال ثبت…":"ثبت برای موارد واجد شرایط"}</button>{result&&<span role="status" className="text-sm">{result}</span>}</div>;
}
