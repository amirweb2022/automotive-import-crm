import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { EmployeeCreateForm } from "@/components/employees/employee-forms";
export default async function NewEmployeePage(){await requireAdmin();return <main className="mx-auto grid w-full max-w-3xl gap-5 p-4 sm:p-6 lg:p-8" dir="rtl"><header className="border-b border-slate-200 pb-5"><Link href="/employees" className="text-sm font-semibold text-indigo-700 hover:underline">بازگشت به فهرست کارمندان</Link><h1 className="mt-3 text-2xl font-bold text-slate-950">افزودن کارمند</h1><p className="mt-2 text-sm text-slate-600">اطلاعات حساب و سطح دسترسی را وارد کنید.</p></header><EmployeeCreateForm/></main>;}
