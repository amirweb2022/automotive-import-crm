import Link from "next/link";
import { requireAuth } from "@/lib/auth";
import { CustomerForm } from "@/components/customers/customer-form";

export default async function NewCustomerPage() { await requireAuth(); return <main className="mx-auto grid max-w-4xl gap-5 p-4 sm:p-6 lg:p-8" dir="rtl"><header><p className="text-sm text-slate-500"><Link className="text-indigo-700 hover:underline" href="/customers">مشتریان</Link> / ثبت</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">ثبت مشتری جدید</h1></header><CustomerForm /></main>; }
