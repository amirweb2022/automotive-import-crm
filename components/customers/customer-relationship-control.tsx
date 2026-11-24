"use client";
import Link from "next/link";
import { useState } from "react";
import { Input } from "@/components/ui/input";
type CustomerMatch = { id: string; displayName: string; phone: string };
export function CustomerRelationshipControl({ vehicleId, current }: { vehicleId: string; current?: { id: string; displayName: string; phone: string } | null }) {
  const [q,setQ]=useState(""); const [matches,setMatches]=useState<CustomerMatch[]>([]); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  async function search(value:string){setQ(value);if(value.trim().length<2){setMatches([]);return;}const r=await fetch(`/api/customers?q=${encodeURIComponent(value)}&pageSize=10`,{cache:"no-store"});const b: {data:{items:CustomerMatch[]}}=await r.json();if(r.ok)setMatches(b.data.items);}
  async function assign(customerId:string){setBusy(true);setError("");try{const r=await fetch(`/api/vehicles/${vehicleId}/customer`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({customerId})});const b=await r.json();if(!r.ok)throw new Error(b.error?.message??"تغییر مشتری انجام نشد.");window.location.reload();}catch(e){setError(e instanceof Error?e.message:"خطا");}finally{setBusy(false);}}
  return <div className="assignment-search"><h3>مشتری فعلی</h3>{current?<p><Link className="text-link" href={`/customers/${current.id}`}>{current.displayName}</Link> · <span dir="ltr">{current.phone}</span></p>:<p>مشتری برای این خودرو ثبت نشده است.</p>}<label>جست‌وجوی مشتری<Input value={q} onChange={e=>void search(e.target.value)} placeholder="نام یا شماره تماس" aria-label="جست‌وجوی مشتری با نام یا شماره تماس"/></label>{matches.length>0&&<ul>{matches.map(c=><li key={c.id}><button type="button" className="secondary-button" disabled={busy||current?.id===c.id} onClick={()=>void assign(c.id)}>{c.displayName} · <span dir="ltr">{c.phone}</span>{current?.id===c.id?" (مشتری فعلی)":""}</button></li>)}</ul>}{error&&<p role="alert" className="field-error">{error}</p>}</div>;
}
