"use client";
import Link from "next/link";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { userFacingError } from "@/lib/http/error-message";
type CustomerMatch = { id: string; displayName: string; phone: string | null };
export function CustomerRelationshipControl({ vehicleId, current }: { vehicleId: string; current?: { id: string; displayName: string; phone: string | null } | null }) {
  const [q,setQ]=useState(""); const [matches,setMatches]=useState<CustomerMatch[]>([]); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  async function search(value:string){setQ(value);if(value.trim().length<2){setMatches([]);setError("");return;}try{const r=await fetch(`/api/customers?q=${encodeURIComponent(value)}&pageSize=10`,{cache:"no-store"});const b=await r.json().catch(()=>({}));if(!r.ok){setMatches([]);setError(userFacingError(b,r.status));return;}setError("");setMatches(b.data.items);}catch{setMatches([]);setError(userFacingError({},0));}}
  async function assign(customerId:string){setBusy(true);setError("");try{const r=await fetch(`/api/vehicles/${vehicleId}/customer`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({customerId})});const b=await r.json().catch(()=>({}));if(!r.ok){setError(userFacingError(b,r.status));return;}window.location.reload();}catch{setError(userFacingError({},0));}finally{setBusy(false);}}
  return <div className="grid gap-3 border-t border-slate-100 pt-4"><h3 className="text-sm font-bold text-slate-900">مشتری فعلی</h3>{current?<p className="text-sm text-slate-700"><Link className="font-semibold text-indigo-700 hover:underline" href={`/customers/${current.id}`}>{current.displayName}</Link> · <span dir="ltr">{current.phone}</span></p>:<p className="text-sm text-slate-500">مشتری برای این خودرو ثبت نشده است.</p>}<label className="grid gap-1.5 text-xs font-semibold text-slate-700">جست‌وجوی مشتری<Input value={q} onChange={e=>void search(e.target.value)} placeholder="نام یا شماره تماس" aria-label="جست‌وجوی مشتری با نام یا شماره تماس"/></label>{matches.length>0&&<ul className="grid gap-2">{matches.map(c=><li key={c.id}><Button type="button" variant="secondary" className="w-full justify-start text-start" disabled={busy||current?.id===c.id} onClick={()=>void assign(c.id)}>{c.displayName} · <span dir="ltr">{c.phone}</span>{current?.id===c.id?" (مشتری فعلی)":""}</Button></li>)}</ul>}{error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}</div>;
}
