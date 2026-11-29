"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast-provider";
import { userFacingError } from "@/lib/http/error-message";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function RecordActions({ recordId, viewHref, viewLabel, editHref, editAction, deleteKind, canDelete = false, disabledReason, onDeleted }: { recordId: string; viewHref?: string; viewLabel?: string; editHref?: string; editAction?: ReactNode; deleteKind?: string; canDelete?: boolean; disabledReason?: string; onDeleted?: () => void }) {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const router = useRouter(); const toast = useToast();
  async function remove() {
    if (!deleteKind || busy) return; setBusy(true); setError("");
    try { const response = await fetch(`/api/admin/records/${deleteKind}/${encodeURIComponent(recordId)}`, { method: "DELETE" }); const result = await response.json().catch(() => ({})); if (!response.ok) { const message = userFacingError(result, response.status); setError(message); toast.error(message); return; } setOpen(false); onDeleted?.(); toast.success("رکورد حذف شد."); router.refresh(); }
    catch { const message = userFacingError({}, 0); setError(message); toast.error(message); } finally { setBusy(false); }
  }
  return <div className="flex items-center gap-2">
    {viewHref && <Link href={viewHref} className="inline-flex min-h-9 items-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">{viewLabel ?? "مشاهده"}</Link>}
    {editAction ?? (editHref && <Link href={editHref} className="inline-flex min-h-9 items-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">ویرایش</Link>)}
    {canDelete && (disabledReason ? <span title={disabledReason} className="cursor-not-allowed rounded-lg px-3 py-2 text-xs text-slate-400">حذف غیرفعال</span> : deleteKind && <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant="danger" size="sm">حذف</Button></DialogTrigger><DialogContent dir="rtl"><DialogHeader><div><DialogTitle>حذف رکورد</DialogTitle><DialogDescription>این عملیات فقط برای رکوردهای بدون سابقه وابسته مجاز است.</DialogDescription></div></DialogHeader>{error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}<div className="flex justify-end gap-2"><DialogClose asChild><Button variant="secondary" disabled={busy}>انصراف</Button></DialogClose><Button variant="danger" disabled={busy} onClick={() => void remove()}>{busy ? "در حال حذف…" : "تأیید حذف"}</Button></div></DialogContent></Dialog>)}
  </div>;
}
