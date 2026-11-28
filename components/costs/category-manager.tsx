"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { RecordActions } from "@/components/ui/record-actions";
import { useToast } from "@/components/ui/toast-provider";
type Item={id:string;name:string;isActive:boolean;sortOrder:number};
export function CostCategoryManager({initial}:{initial:Item[]}) {
  const [items,setItems]=useState(initial),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[dialog,setDialog]=useState<string|null>(null);
  const toast=useToast();
  async function save(e:React.FormEvent<HTMLFormElement>,item?:Item) {
    e.preventDefault(); if(busy)return; setBusy(true); setError(""); const form=e.currentTarget; const f=new FormData(form);
    const data={name:String(f.get("name")),sortOrder:Number(f.get("sortOrder")),isActive:f.get("isActive")==="on"};
    try { const r=await fetch(item?`/api/cost-categories/${item.id}`:"/api/cost-categories",{method:item?"PATCH":"POST",headers:{"content-type":"application/json"},body:JSON.stringify(data)}); const j=await r.json(); if(!r.ok){setError(j.error?.message||"ذخیره انجام نشد.");return;} setItems(old=>item?old.map(x=>x.id===item.id?j.data:x):[...old,j.data]); setNotice("تغییرات دسته هزینه ذخیره شد."); form.reset();setDialog(null);toast.success("دسته هزینه با موفقیت ذخیره شد."); }
    catch { setError("ارتباط با سرور برقرار نشد. دوباره تلاش کنید."); } finally { setBusy(false); }
  }
  const formFields=(item?:Item)=><><label className="grid gap-1.5 text-sm font-medium text-slate-700">نام دسته<Input name="name" defaultValue={item?.name} required maxLength={80}/></label><label className="grid gap-1.5 text-sm font-medium text-slate-700">ترتیب نمایش<Input name="sortOrder" type="number" min="0" defaultValue={item?.sortOrder ?? 0}/></label><label className="flex items-center gap-2 text-sm text-slate-700"><input name="isActive" type="checkbox" defaultChecked={item?.isActive ?? true}/> دسته فعال باشد</label></>;
  return <section dir="rtl" className="grid gap-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">دسته‌های غیرفعال در سوابق قبلی حفظ می‌شوند.</p><Dialog open={dialog==="create"} onOpenChange={open=>setDialog(open?"create":null)}><DialogTrigger asChild><Button>افزودن دسته</Button></DialogTrigger><DialogContent><DialogHeader><div><DialogTitle>افزودن دسته هزینه</DialogTitle><DialogDescription>نام و ترتیب نمایش را وارد کنید.</DialogDescription></div></DialogHeader><form className="grid gap-4" onSubmit={e=>void save(e)}>{formFields()}<Button disabled={busy}>{busy?"در حال ذخیره…":"افزودن دسته"}</Button></form></DialogContent></Dialog></div>
    {error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}{notice&&<p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {items.length===0?<EmptyState title="دسته هزینه‌ای ثبت نشده است" description="برای ثبت هزینه، ابتدا یک دسته ایجاد کنید."/>:<div className="grid gap-3 sm:grid-cols-2">{items.map(x=><Card key={x.id} className="flex items-center justify-between gap-4"><div><h2 className="font-semibold text-slate-900">{x.name}</h2><p className="mt-1 text-sm text-slate-500">ترتیب نمایش: {x.sortOrder}</p><StatusBadge tone={x.isActive?"active":"inactive"}>{x.isActive?"فعال":"غیرفعال"}</StatusBadge></div><div className="flex items-center gap-2"><Dialog open={dialog==="edit:"+x.id} onOpenChange={open=>setDialog(open?"edit:"+x.id:null)}><DialogTrigger asChild><Button variant="secondary" onClick={()=>setDialog("edit:"+x.id)}>ویرایش</Button></DialogTrigger><DialogContent><DialogHeader><div><DialogTitle>ویرایش دسته هزینه</DialogTitle><DialogDescription>تغییرات در سوابق گذشته حفظ می‌شوند.</DialogDescription></div></DialogHeader><form className="grid gap-4" onSubmit={e=>void save(e,x)}>{formFields(x)}<Button disabled={busy}>{busy?"در حال ذخیره…":"ذخیره تغییرات"}</Button></form></DialogContent></Dialog><RecordActions recordId={x.id} deleteKind="cost-categories" canDelete onDeleted={()=>setItems(old=>old.filter(item=>item.id!==x.id))}/></div></Card>)}</div>}
  </section>;
}
