import Link from "next/link";
import { requireAuth } from "@/lib/auth";
import { trackingLinksService } from "@/lib/customers/tracking-links";
import { customerSearchSchema } from "@/lib/customers/validation";
import { TrackingLinkCopy, TrackingLinkUrl } from "@/components/customers/tracking-link-copy";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const dynamic = "force-dynamic";

export default async function TrackingLinksPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; page?: string | string[] }> }) {
  await requireAuth();
  const params = await searchParams;
  const parsed = customerSearchSchema.safeParse({ q: params.q ?? "", page: params.page ?? 1, pageSize: 10 });
  const query = parsed.success ? parsed.data : { q: "", page: 1, pageSize: 10 };
  const result = await trackingLinksService.search(query.q, query.page, query.pageSize);

  return <PageContainer>
    <PageHeader eyebrow="ارتباط با مشتری" title="لینک‌های رهگیری" description="پیوند دائمی رهگیری مشتریانی که پرونده حمل باز دارند." />
    <Card className="grid gap-3">
      <div>
        <label htmlFor="tracking-links-search" className="text-sm font-semibold text-slate-700">جست‌وجوی مشتری</label>
        <p className="mt-1 text-xs text-slate-500">نام یا شماره تماس را وارد کنید.</p>
      </div>
      <form action="/tracking-links" className="flex flex-col gap-2 sm:flex-row">
        <SearchInput id="tracking-links-search" name="q" defaultValue={query.q} placeholder="نام یا شماره تماس مشتری" />
        <button className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">جست‌وجو</button>
      </form>
    </Card>
    <p className="text-sm text-slate-600">تعداد مشتریان واجد شرایط: {result.total.toLocaleString("fa-IR")}</p>
    {result.items.length === 0
      ? <EmptyState title={query.q ? "مشتری واجد شرایطی پیدا نشد" : "مشتری دارای پرونده باز وجود ندارد"} description={query.q ? "عبارت جست‌وجو را تغییر دهید." : "با بازشدن پرونده حمل برای مشتری، پیوند رهگیری او در این فهرست نمایش داده می‌شود."} />
      : <div className="min-w-0 overflow-x-auto rounded-xl">
          <Table>
            <TableHeader><TableRow><TableHead>نام مشتری</TableHead><TableHead>لینک رهگیری</TableHead><TableHead>عملیات</TableHead></TableRow></TableHeader>
            <TableBody>{result.items.map(customer => <TableRow key={customer.id}>
                <TableCell className="min-w-36 font-semibold text-slate-900"><Link className="hover:underline" href={`/customers/${customer.id}`}>{customer.displayName}</Link></TableCell>
                <TableCell className="min-w-64"><TrackingLinkUrl token={customer.trackingToken} /></TableCell>
                <TableCell><TrackingLinkCopy token={customer.trackingToken} showLink={false} /></TableCell>
              </TableRow>)}</TableBody>
          </Table>
        </div>}
    <Pagination page={query.page} totalPages={result.totalPages} href={page => `/tracking-links?q=${encodeURIComponent(query.q)}&page=${page}`} />
  </PageContainer>;
}
