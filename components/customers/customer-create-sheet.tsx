"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CustomerForm } from "@/components/customers/customer-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";
export function CustomerCreateSheet() {
  const [open, setOpen] = useState(false); const router = useRouter(); const toast = useToast();
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button>ثبت مشتری جدید</Button></DialogTrigger><DialogContent dir="rtl" aria-describedby="customer-create-description"><DialogHeader><div><DialogTitle>ثبت مشتری جدید</DialogTitle><DialogDescription id="customer-create-description">اطلاعات تماس و شناسایی مشتری را وارد کنید.</DialogDescription></div><DialogClose asChild><Button variant="ghost" size="sm">بستن</Button></DialogClose></DialogHeader><CustomerForm onSuccess={id => { setOpen(false); toast.success("مشتری با موفقیت ثبت شد."); router.push(`/customers/${id}`); router.refresh(); }}/></DialogContent></Dialog>;
}
