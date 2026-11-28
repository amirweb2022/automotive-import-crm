"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CreateFormClient } from "@/components/transport/create-form-client";
import { transportFormConfig, type FormKind } from "@/components/transport/form-config";
import { useToast } from "@/components/ui/toast-provider";

export function TransportCreateDialog({ kind, label }: { kind: FormKind; label: string }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const toast = useToast();
  const paths: Record<FormKind, string> = { cases: "/shipments", voyages: "/voyages", carriers: "/carriers", trips: "/carrier-trips" };
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><Button>{label}</Button></DialogTrigger>
    <DialogContent dir="rtl" aria-describedby={`${kind}-create-description`}>
      <DialogHeader><div><DialogTitle>{transportFormConfig[kind].title}</DialogTitle><DialogDescription id={`${kind}-create-description`}>اطلاعات موردنیاز را وارد کنید.</DialogDescription></div><DialogClose asChild><Button variant="ghost" size="sm">بستن</Button></DialogClose></DialogHeader>
      <CreateFormClient kind={kind} config={transportFormConfig[kind]} embedded onSuccess={id => { setOpen(false); toast.success("اطلاعات با موفقیت ثبت شد."); router.push(`${paths[kind]}/${id}`); router.refresh(); }}/>
    </DialogContent>
  </Dialog>;
}
