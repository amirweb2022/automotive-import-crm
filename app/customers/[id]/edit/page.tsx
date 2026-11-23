import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { customerService } from "@/lib/customers/service";
import { CustomerForm } from "@/components/customers/customer-form";

export default async function EditCustomerPage({params}:PageProps<"/customers/[id]/edit">){await requireAuth();const {id}=await params;const customer=await customerService.get(id);if(!customer)notFound();return <main className="mx-auto grid max-w-4xl gap-5 p-4 sm:p-6 lg:p-8" dir="rtl"><header><p className="text-sm text-slate-500"><Link className="text-indigo-700 hover:underline" href={`/customers/${id}`}>{customer.displayName}</Link> / ویرایش</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">ویرایش مشتری</h1></header><CustomerForm initial={customer}/></main>}
