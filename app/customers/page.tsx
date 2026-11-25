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
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { RecordActions } from "@/components/ui/record-actions";
import { CustomerEditSheet } from "@/components/customers/customer-edit-sheet";

export const dynamic = "force-dynamic";
export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  const actor = await requireAuth();
  const params = await searchParams;
  const parsed = customerSearchSchema.safeParse({ q: params.q ?? "", page: params.page ?? 1, pageSize: 10 });
  const query = parsed.success ? parsed.data : { q: "", page: 1, pageSize: 10 };
  const result = await customerService.search(query.q, query.page, query.pageSize);
  return <PageContainer>
    <PageHeader eyebrow="مدیریت ارتباط با مشتری" title="مشتریان" description="اطلاعات تماس و خودروهای مرتبط با هر مشتری" actions={<CustomerCreateSheet />} />
    <Card className="grid gap-3"><div><label htmlFor="customer-search" className="text-sm font-semibold text-slate-700">جست‌وجوی مشتری</label><p className="mt-1 text-xs text-slate-500">نام، شماره تماس یا شناسه را وارد کنید.</p></div><form action="/customers" className="flex flex-col gap-2 sm:flex-row"><SearchInput id="customer-search" name="q" defaultValue={query.q}/><button className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold hover:bg-slate-50">جست‌وجو</button></form></Card>
    <p className="text-sm text-slate-600">{result.total.toLocaleString("fa-IR")} مشتری</p>
    {result.items.length === 0 ? <EmptyState title={query.q ? "مشتری‌ای پیدا نشد" : "هنوز مشتری‌ای ثبت نشده است"} description={query.q ? "عبارت جست‌وجو را تغییر دهید یا مشتری جدیدی ثبت کنید." : "برای شروع، پرونده نخستین مشتری را بسازید."} action={!query.q ? <CustomerCreateSheet /> : undefined}/> :
      <Table><TableHeader><TableRow><TableHead>نام مشتری</TableHead><TableHead>نوع</TableHead><TableHead>شماره تماس</TableHead><TableHead>شناسه</TableHead><TableHead>عملیات</TableHead></TableRow></TableHeader><TableBody>{result.items.map((customer) => <TableRow key={customer.id}><TableCell className="font-semibold text-slate-900"><Link className="hover:underline" href={`/customers/${customer.id}`}>{customer.displayName}</Link></TableCell><TableCell><StatusBadge>{customer.type === "COMPANY" ? "شرکت" : "شخص حقیقی"}</StatusBadge></TableCell><TableCell dir="ltr">{customer.phone}</TableCell><TableCell dir="ltr">{customer.nationalId || "—"}</TableCell><TableCell><RecordActions recordId={customer.id} editAction={<CustomerEditSheet customer={customer}/>} deleteKind="customers" canDelete={actor.role === "ADMIN"}/></TableCell></TableRow>)}</TableBody></Table>}
    <Pagination page={query.page} totalPages={result.totalPages} href={(page) => `/customers?q=${encodeURIComponent(query.q)}&page=${page}`}/>
  </PageContainer>;
}
