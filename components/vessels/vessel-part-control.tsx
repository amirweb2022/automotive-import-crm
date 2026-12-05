"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export function VesselPartControl({ id, partNumber }: { id: string; partNumber: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(partNumber ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setSuccess("");
    try {
      const response = await fetch(`/api/vessel-shipments/${id}/part`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partNumber: value.trim() || null }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? "ذخیره پارت انجام نشد.");
      setSuccess("پارت با موفقیت به‌روزرسانی شد.");
      setOpen(false);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ذخیره پارت انجام نشد.");
    } finally { setBusy(false); }
  }

  return <>
    <Button type="button" variant="secondary" onClick={() => { setValue(partNumber ?? ""); setError(""); setSuccess(""); setOpen(true); }}>ویرایش پارت</Button>
    {success && <span role="status" className="text-sm text-emerald-700">{success}</span>}
    <Dialog open={open} onOpenChange={next => { if (!busy) setOpen(next); }}>
      <DialogContent dir="rtl" aria-describedby="vessel-part-description">
        <DialogHeader><DialogTitle>ویرایش پارت</DialogTitle><DialogDescription id="vessel-part-description">شماره پارت را وارد کنید یا برای پاک‌کردن آن، مقدار را خالی بگذارید.</DialogDescription></DialogHeader>
        <form className="grid gap-4" onSubmit={event => void save(event)}>
          <label className="grid gap-2 text-sm font-medium">پارت<Input name="partNumber" dir="ltr" inputMode="numeric" value={value} onChange={event => setValue(event.target.value)} /></label>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره"}</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => setOpen(false)}>انصراف</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}
