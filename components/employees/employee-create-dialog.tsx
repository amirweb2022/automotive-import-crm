"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { EmployeeCreateForm } from "@/components/employees/employee-forms";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";

export function EmployeeCreateDialog() {
  const [open, setOpen] = useState(false); const router = useRouter(); const toast = useToast();
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button>افزودن کارمند</Button></DialogTrigger><DialogContent dir="rtl" aria-describedby="employee-create-description"><DialogHeader><div><DialogTitle>افزودن کارمند</DialogTitle><DialogDescription id="employee-create-description">اطلاعات حساب و سطح دسترسی را وارد کنید.</DialogDescription></div><DialogClose asChild><Button variant="ghost" size="sm">بستن</Button></DialogClose></DialogHeader><EmployeeCreateForm onSuccess={id => { setOpen(false); toast.success("کارمند با موفقیت ایجاد شد."); router.push(`/employees/${id}`); router.refresh(); }}/></DialogContent></Dialog>;
}
