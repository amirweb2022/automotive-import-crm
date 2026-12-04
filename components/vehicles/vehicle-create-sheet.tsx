"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { VehicleForm } from "@/components/vehicles/vehicle-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";
export function VehicleCreateSheet() {
  const [open, setOpen] = useState(false); const router = useRouter(); const toast = useToast();
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant="secondary">ثبت تکی خودرو</Button></DialogTrigger><DialogContent dir="rtl" aria-describedby="vehicle-create-description"><DialogHeader><div><DialogTitle>ثبت خودروی جدید</DialogTitle><DialogDescription id="vehicle-create-description">اطلاعات پایه خودرو را وارد کنید.</DialogDescription></div><DialogClose asChild><Button variant="ghost" size="sm">بستن</Button></DialogClose></DialogHeader><VehicleForm onSuccess={id => { setOpen(false); toast.success("خودرو با موفقیت ثبت شد."); router.push(`/vehicles/${id}`); router.refresh(); }}/></DialogContent></Dialog>;
}
