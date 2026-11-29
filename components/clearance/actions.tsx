"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";
import { userFacingError } from "@/lib/http/error-message";

export function ClearanceMutation({ endpoint, payload, children, disabled = false, variant = "secondary" }: { endpoint: string; payload: Record<string, unknown>; children: React.ReactNode; disabled?: boolean; variant?: "primary" | "secondary" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();
  async function submit() {
    setBusy(true); setError("");
    try {
      const response = await fetch(endpoint, { method: endpoint.endsWith("/complete") || endpoint === "/api/clearance" ? "POST" : "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      if (!response.ok) { const result = await response.json().catch(() => ({})); const message = userFacingError(result, response.status); setError(message); toast.error(message); return; }
      router.refresh();
    } catch { const message = userFacingError({}, 0); setError(message); toast.error(message); }
    finally { setBusy(false); }
  }
  return <span className="inline-grid justify-items-start gap-2"><Button type="button" variant={variant} loading={busy} disabled={disabled} onClick={submit}>{busy ? "در حال ثبت…" : children}</Button>{error && <span role="alert" className="text-sm text-rose-700">{error}</span>}</span>;
}

export function StartClearanceButton({ shipmentCaseId }: { shipmentCaseId: string }) {
  return <ClearanceMutation endpoint="/api/clearance" payload={{ shipmentCaseId }}>شروع ترخیص</ClearanceMutation>;
}

export function StepAction({ processId, stepId, action, disabled = false }: { processId: string; stepId: string; action: "start" | "complete"; disabled?: boolean }) {
  return <ClearanceStepForm processId={processId} stepId={stepId} action={action} disabled={disabled} />;
}

export function CompleteClearanceButton({ processId, disabled }: { processId: string; disabled: boolean }) {
  return <ClearanceMutation endpoint={`/api/clearance/${processId}/complete`} payload={{}} variant="primary" disabled={disabled}>تأیید نهایی و تکمیل ترخیص</ClearanceMutation>;
}

export function ClearanceEditor({ processId, employeeId, notes, employees }: { processId: string; employeeId: string | null; notes: string | null; employees: { id: string; fullName: string }[] }) {
  const router = useRouter();
  const [assigned, setAssigned] = useState(employeeId ?? "");
  const [memo, setMemo] = useState(notes ?? "");
  const [error, setError] = useState("");
  const toast = useToast();
  async function save() {
    setError("");
    try {
      const response = await fetch(`/api/clearance/${processId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ assignedEmployeeId: assigned || null, notes: memo || null }) });
      if (!response.ok) { const result = await response.json().catch(() => ({})); const message = userFacingError(result, response.status); setError(message); toast.error(message); return; }
      toast.success("اطلاعات ترخیص ذخیره شد.");
      router.refresh();
    } catch { const message = userFacingError({}, 0); setError(message); toast.error(message); }
  }
  return <form className="grid gap-4" onSubmit={event => { event.preventDefault(); void save(); }}>
    <label className="grid gap-2 text-sm font-semibold text-slate-700">مسئول ترخیص<Select value={assigned} onChange={event => setAssigned(event.target.value)}><option value="">بدون مسئول</option>{employees.map(employee => <option key={employee.id} value={employee.id}>{employee.fullName}</option>)}</Select></label>
    <label className="grid gap-2 text-sm font-semibold text-slate-700">یادداشت و گزارش مشکل<Textarea value={memo} onChange={event => setMemo(event.target.value)} /></label>
    <Button type="submit" variant="secondary" className="w-fit">ذخیره اطلاعات</Button>
    {error && <span role="alert" className="text-sm text-rose-700">{error}</span>}
  </form>;
}

export function StepDefinitionForm({ step, onSuccess }: { step?: { id: string; name: string; description: string | null; sortOrder: number; isRequired: boolean; isActive: boolean }; onSuccess?: () => void } = {}) {
  const router = useRouter();
  const [error, setError] = useState(""); const [busy,setBusy]=useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(busy)return; setBusy(true); setError(""); const element=event.currentTarget; const form = new FormData(element);
    const payload = { name: String(form.get("name")), description: String(form.get("description") || "") || null, sortOrder: Number(form.get("sortOrder")), isRequired: form.get("isRequired") === "on", isActive: form.get("isActive") === "on" };
    try { const response = await fetch(step ? `/api/clearance/step-definitions/${step.id}` : "/api/clearance/step-definitions", { method: step ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      if (!response.ok) { const result = await response.json().catch(() => ({})); setError(userFacingError(result, response.status)); return; }
      element.reset(); onSuccess?.(); router.refresh();
    } catch { setError("ارتباط با سرور برقرار نشد. ورودی‌ها حفظ شدند."); } finally { setBusy(false); }
  }
  return <form className="grid gap-4" onSubmit={submit}>
    <label className="grid gap-2 text-sm font-semibold text-slate-700">نام مرحله<Input name="name" required maxLength={160} defaultValue={step?.name} /></label>
    <label className="grid gap-2 text-sm font-semibold text-slate-700">توضیحات<Input name="description" defaultValue={step?.description ?? ""} /></label>
    <label className="grid gap-2 text-sm font-semibold text-slate-700">ترتیب<Input name="sortOrder" type="number" min="0" defaultValue={step?.sortOrder ?? 0} required /></label>
    <label className="flex items-center gap-2 text-sm text-slate-700"><input name="isRequired" type="checkbox" defaultChecked={step?.isRequired ?? true} />الزامی</label>
    <label className="flex items-center gap-2 text-sm text-slate-700"><input name="isActive" type="checkbox" defaultChecked={step?.isActive ?? true} />فعال</label>
    <Button disabled={busy} variant={step ? "secondary" : "primary"}>{busy ? "در حال ذخیره…" : step ? "ذخیره تغییرات" : "افزودن مرحله"}</Button>
    {error && <span role="alert" className="text-sm text-rose-700">{error}</span>}
  </form>;
}

export function StepDefinitionDialog({ step }: { step?: { id: string; name: string; description: string | null; sortOrder: number; isRequired: boolean; isActive: boolean } }) {
  const [open, setOpen] = useState(false);
  const toast=useToast();
  const title = step ? "ویرایش مرحله ترخیص" : "افزودن مرحله ترخیص";
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant={step ? "secondary" : "primary"}>{title}</Button></DialogTrigger><DialogContent dir="rtl"><DialogHeader><div><DialogTitle>{title}</DialogTitle><DialogDescription>مشخصات مرحله را وارد یا به‌روزرسانی کنید.</DialogDescription></div><DialogClose asChild><Button variant="ghost" size="sm">بستن</Button></DialogClose></DialogHeader><StepDefinitionForm step={step} onSuccess={() => {setOpen(false);toast.success(step?"مرحله با موفقیت ویرایش شد.":"مرحله با موفقیت افزوده شد.");}}/></DialogContent></Dialog>;
}

function ClearanceStepForm({ processId, stepId, action, disabled }: { processId: string; stepId: string; action: "start" | "complete"; disabled: boolean }) {
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const toast = useToast();
  async function submit() {
    try {
      const response = await fetch(`/api/clearance/${processId}/steps/${stepId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, notes: notes || null }) });
      if (!response.ok) { const result = await response.json().catch(() => ({})); const message = userFacingError(result, response.status); setError(message); toast.error(message); return; }
      toast.success(action === "start" ? "مرحله آغاز شد." : "مرحله تکمیل شد.");
      router.refresh();
    } catch { const message = userFacingError({}, 0); setError(message); toast.error(message); }
  }
  return <span className="grid justify-items-start gap-2"><label className="grid gap-2 text-sm font-semibold text-slate-700">یادداشت مرحله<Input value={notes} onChange={event => setNotes(event.target.value)} /></label><Button type="button" variant="secondary" disabled={disabled} onClick={() => void submit()}>{action === "start" ? "شروع مرحله" : "تکمیل مرحله"}</Button>{error && <span role="alert" className="text-sm text-rose-700">{error}</span>}</span>;
}
