"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
export function VesselStatusControl({ id, status }: { id: string; status: string }) {
 const router=useRouter();const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 const next:Record<string,string>={PREPARING:"LOADED_ON_VESSEL",LOADED_ON_VESSEL:"AT_SEA",AT_SEA:"ARRIVED_AT_BANDAR_LENGEH"};
 const labels:Record<string,string>={LOADED_ON_VESSEL:"تأیید بارگیری",AT_SEA:"ثبت حرکت شناور",ARRIVED_AT_BANDAR_LENGEH:"ثبت ورود به بندر لنگه"};
 const target=next[status]; if(!target)return <span className="text-sm text-slate-500">شناور به بندر لنگه رسیده است</span>;
 return <div className="grid justify-items-start gap-1"><button type="button" disabled={busy} className="min-h-10 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white disabled:opacity-50" onClick={async()=>{setBusy(true);setMessage("");try{const response=await fetch(`/api/vessel-shipments/${id}/status`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:target})});const body=await response.json();if(!response.ok)throw new Error(body.error?.message??"ثبت وضعیت انجام نشد");setMessage(`تغییر یافت: ${body.data.changed}، نیازمند بررسی: ${body.data.skipped.length}`);router.refresh();}catch(error){setMessage(error instanceof Error?error.message:"خطا");}finally{setBusy(false);}}}>{busy?"در حال ثبت…":labels[target]}</button>{message&&<span role="status" className="text-xs">{message}</span>}</div>;
}
