"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CustomerForm } from "@/components/customers/customer-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";
type Customer = { id: string; type: string; displayName: string; phone: string | null; alternatePhone: string | null; nationalId: string | null; registrationNumber: string | null; contactPerson: string | null; notes: string | null };
export function CustomerEditSheet({ customer }: { customer: Customer }) {
  const [open, setOpen] = useState(false); const router = useRouter(); const toast = useToast();
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button>ویرایش اطلاعات</Button></DialogTrigger><DialogContent dir="rtl" aria-describedby="customer-edit-description"><DialogHeader><div><DialogTitle>ویرایش مشتری</DialogTitle><DialogDescription id="customer-edit-description">اطلاعات تماس و شناسایی را به‌روزرسانی کنید.</DialogDescription></div><DialogClose asChild><Button variant="ghost" size="sm">بستن</Button></DialogClose></DialogHeader><CustomerForm initial={customer} onSuccess={() => { setOpen(false); toast.success("اطلاعات مشتری با موفقیت ویرایش شد."); router.refresh(); }}/></DialogContent></Dialog>;
}
