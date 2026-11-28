"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SmsTokenEditor } from "@/components/sms/token-editor";
import { useToast } from "@/components/ui/toast-provider";
import { useRouter } from "next/navigation";
const eventLabels: Record<string, string> = { LOADED_ON_VESSEL: "بارگیری روی کشتی", AT_SEA: "حرکت دریایی", UNLOADED_AT_LENGEH: "تخلیه در بندر لنگه", WAITING_FOR_CARRIER: "آماده حمل زمینی", IN_TRANSIT_TO_DESTINATION: "حرکت به مقصد", ARRIVED_BEHIND_FENCE: "ورود به محوطه گمرکی", IN_CLEARANCE: "آغاز ترخیص", CLEARED: "پایان ترخیص" };
type TemplateInitial = { eventType: string; name: string; body: string };
export function SmsTemplateForm({ initial }: { initial?: TemplateInitial }) {
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [open,setOpen]=useState(false); const toast=useToast(); const router=useRouter();
  const [body, setBody] = useState(initial?.body ?? "");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if(busy)return; setError(""); const element=event.currentTarget; const form = new FormData(element); if (!body.trim()) { setError("متن پیامک را وارد کنید."); return; } setBusy(true);
    try { const response = await fetch("/api/sms/templates", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ eventType: form.get("eventType"), name: form.get("name"), body, isActive: false }) }); const json = await response.json(); if (!response.ok) { setError(json.error?.message ?? "قالب ذخیره نشد. ورودی‌ها را بررسی کنید."); return; } element.reset(); setBody(""); setOpen(false); toast.success("نسخه قالب پیامک با موفقیت ذخیره شد."); router.refresh(); }
    catch { setError("ارتباط با سرور برقرار نشد. دوباره تلاش کنید."); } finally { setBusy(false); }
  }
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant={initial ? "secondary" : "primary"}>{initial ? "ساخت نسخه جدید" : "ساخت نسخه پیشنهادی قالب"}</Button></DialogTrigger><DialogContent><DialogHeader><div><DialogTitle>{initial ? "ساخت نسخه جدید قالب" : "ساخت نسخه پیشنهادی قالب"}</DialogTitle><DialogDescription>نسخه جدید غیرفعال می‌ماند تا پس از بازبینی، مدیر آن را فعال کند.</DialogDescription></div></DialogHeader>
    <form onSubmit={e=>void submit(e)} className="grid gap-4"><label className="grid gap-1.5 text-sm font-medium text-slate-700">رویداد حمل<Select name="eventType" required defaultValue={initial?.eventType}>{Object.entries(eventLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</Select></label><label className="grid gap-1.5 text-sm font-medium text-slate-700">نام قالب<Input name="name" required maxLength={160} defaultValue={initial?.name}/></label><div className="grid gap-1.5 text-sm font-medium text-slate-700"><span>متن فارسی پیامک</span><SmsTokenEditor value={body} onChange={setBody}/></div><p className="text-sm leading-6 text-slate-500">متغیرهای قالب حفظ می‌شوند. ساخت قالب پیامکی ارسال نمی‌کند.</p>{error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}<Button disabled={busy}>{busy?"در حال ذخیره…":"ذخیره نسخه غیرفعال"}</Button></form>
  </DialogContent></Dialog>;
}
