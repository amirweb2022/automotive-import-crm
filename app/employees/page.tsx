import Link from "next/link";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { EmployeeCreateDialog } from "@/components/employees/employee-create-dialog";
import { RecordActions } from "@/components/ui/record-actions";
export const dynamic="force-dynamic";
export default async function EmployeesPage({searchParams}:PageProps<"/employees">){await requireAdmin();const params=await searchParams;const raw=params.q;const q=(Array.isArray(raw)?raw[0]:raw??"").trim();const pattern=`%${q.replace(/[\\%_]/g,"\\$&")}%`;const result=await query<{id:string;fullName:string;username:string;role:"ADMIN"|"EMPLOYEE";isActive:boolean;createdAt:Date}>(`SELECT id,full_name AS "fullName",username,role,is_active AS "isActive",created_at AS "createdAt" FROM employees ${q?`WHERE full_name ILIKE $1 ESCAPE E'\\\\' OR username ILIKE $1 ESCAPE E'\\\\'`:""} ORDER BY created_at DESC`,q?[pattern]:[]);const rows=result.rows;
return <PageContainer className="gap-5"><PageHeader eyebrow="مدیریت دسترسی" title="کارمندان" description="مدیریت حساب‌ها، نقش‌ها و وضعیت دسترسی کارکنان." actions={<EmployeeCreateDialog />} />
<Card><form className="grid gap-3 sm:grid-cols-[1fr_auto]" role="search"><label className="grid gap-1.5 text-sm font-medium text-slate-700" htmlFor="employee-query">جست‌وجو بر اساس نام یا نام کاربری<Input id="employee-query" name="q" defaultValue={q} placeholder="نام یا نام کاربری"/></label><Button className="self-end">جست‌وجو</Button></form><p className="mt-4 text-sm text-slate-600" role="status">{new Intl.NumberFormat("fa-IR").format(rows.length)} حساب{q?" مطابق جست‌وجو":""}</p></Card>
{rows.length?<Table><TableHeader><TableRow><TableHead>نام کامل</TableHead><TableHead>نام کاربری</TableHead><TableHead>نقش</TableHead><TableHead>وضعیت</TableHead><TableHead>تاریخ ایجاد</TableHead><TableHead>عملیات</TableHead></TableRow></TableHeader><TableBody>{rows.map(employee=><TableRow key={employee.id}><TableCell><Link className="font-semibold text-indigo-700 hover:underline" href={`/employees/${employee.id}`}>{employee.fullName}</Link></TableCell><TableCell dir="ltr">{employee.username}</TableCell><TableCell><StatusBadge>{employee.role==="ADMIN"?"مدیر":"کارمند"}</StatusBadge></TableCell><TableCell><StatusBadge tone={employee.isActive?"active":"inactive"}>{employee.isActive?"فعال":"غیرفعال"}</StatusBadge></TableCell><TableCell>{new Intl.DateTimeFormat("fa-IR",{dateStyle:"medium",timeZone:"Asia/Tehran",calendar:"persian"}).format(employee.createdAt)}</TableCell><TableCell><RecordActions recordId={employee.id} editHref={`/employees/${employee.id}`} canDelete disabledReason="حساب‌ها باید با غیرفعال‌سازی حفظ شوند."/></TableCell></TableRow>)}</TableBody></Table>:<EmptyState title={q?"کارمندی با این مشخصات پیدا نشد":"هنوز حساب کارمندی ثبت نشده است"} description={q?"عبارت جست‌وجو را تغییر دهید.":"برای ایجاد حساب، از افزودن کارمند استفاده کنید."}/>}</PageContainer>;}
