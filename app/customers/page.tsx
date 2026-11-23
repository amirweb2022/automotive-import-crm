import Link from "next/link";
import { requireAuth } from "@/lib/auth";
import { customerService } from "@/lib/customers/service";
import { customerSearchSchema } from "@/lib/customers/validation";
import { CustomerCreateSheet } from "@/components/customers/customer-create-sheet";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const dynamic = "force-dynamic";
export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  await requireAuth();
  const params = await searchParams;
  const parsed = customerSearchSchema.safeParse({ q: params.q ?? "", page: params.page ?? 1, pageSize: 10 });
  const query = parsed.success ? parsed.data : { q: "", page: 1, pageSize: 10 };
  const result = await customerService.search(query.q, query.page, query.pageSize);
  return <section dir="rtl" className="mx-auto grid w-full max-w-7xl gap-6 px-1">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5"><div><p className="mb-1 text-xs font-semibold text-indigo-700">مدیریت ارتباط با مشتری</p><h1 className="text-2xl font-bold tracking-tight text-slate-950">مشتریان</h1><p className="mt-2 text-sm text-slate-500">اطلاعات تماس و خودروهای مرتبط با هر مشتری</p></div><CustomerCreateSheet /></header>
    <Card className="grid gap-3"><div><label htmlFor="customer-search" className="text-sm font-semibold text-slate-700">جست‌وجوی مشتری</label><p className="mt-1 text-xs text-slate-500">نام، شماره تماس یا شناسه را وارد کنید.</p></div><form action="/customers" className="flex flex-col gap-2 sm:flex-row"><SearchInput id="customer-search" name="q" defaultValue={query.q}/><button className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold hover:bg-slate-50">جست‌وجو</button></form></Card>
    <p className="text-sm text-slate-600">{result.total.toLocaleString("fa-IR")} مشتری</p>
    {result.items.length === 0 ? <EmptyState title={query.q ? "مشتری‌ای پیدا نشد" : "هنوز مشتری‌ای ثبت نشده است"} description={query.q ? "عبارت جست‌وجو را تغییر دهید یا مشتری جدیدی ثبت کنید." : "برای شروع، پرونده نخستین مشتری را بسازید."} action={!query.q ? <Link className="font-semibold text-indigo-700 underline" href="/customers/new">ثبت مشتری جدید</Link> : undefined}/> :
      <Table><TableHeader><TableRow><TableHead>نام مشتری</TableHead><TableHead>نوع</TableHead><TableHead>شماره تماس</TableHead><TableHead>شناسه</TableHead><TableHead><span className="sr-only">پرونده</span></TableHead></TableRow></TableHeader><TableBody>{result.items.map((customer) => <TableRow key={customer.id}><TableCell className="font-semibold text-slate-900">{customer.displayName}</TableCell><TableCell><StatusBadge>{customer.type === "COMPANY" ? "شرکت" : "شخص حقیقی"}</StatusBadge></TableCell><TableCell dir="ltr">{customer.phone}</TableCell><TableCell dir="ltr">{customer.nationalId || "—"}</TableCell><TableCell><Link className="font-semibold text-indigo-700 underline-offset-4 hover:underline" href={`/customers/${customer.id}`}>مشاهده پرونده <span aria-hidden="true">←</span></Link></TableCell></TableRow>)}</TableBody></Table>}
    <Pagination page={query.page} totalPages={result.totalPages} href={(page) => `/customers?q=${encodeURIComponent(query.q)}&page=${page}`}/>
  </section>;
}
