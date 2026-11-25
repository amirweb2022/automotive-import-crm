import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SmsTemplateForm } from "@/components/sms/template-form";
import { SmsTemplateActivation } from "@/components/sms/template-activation";
import { EmptyState } from "@/components/ui/empty-state";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RecordActions } from "@/components/ui/record-actions";

const eventLabels: Record<string, string> = { LOADED_ON_VESSEL: "بارگیری روی کشتی", AT_SEA: "حرکت دریایی", UNLOADED_AT_LENGEH: "تخلیه در بندر لنگه", WAITING_FOR_CARRIER: "آماده حمل زمینی", IN_TRANSIT_TO_DESTINATION: "حرکت به مقصد", ARRIVED_BEHIND_FENCE: "ورود به محوطه گمرکی", IN_CLEARANCE: "آغاز ترخیص", CLEARED: "پایان ترخیص" };

export default async function SmsTemplatesPage() {
  const actor = await requireAuth();
  const templates = await prisma.smsTemplate.findMany({ orderBy: [{ eventType: "asc" }, { version: "desc" }] });
  return <PageContainer className="gap-5">
    <PageHeader eyebrow="مدیریت محتوای پیامک" title="قالب‌های پیامک" description="نسخه‌ها حفظ می‌شوند؛ متن فقط با اقدام صریح مدیر فعال می‌شود." />
    {actor.role === "ADMIN" && <SmsTemplateForm/>}
    {templates.length ? <Table><TableHeader><TableRow><TableHead>رویداد</TableHead><TableHead>نام</TableHead><TableHead>نسخه</TableHead><TableHead>وضعیت</TableHead><TableHead>متن قالب</TableHead>{actor.role === "ADMIN" && <TableHead>مدیریت</TableHead>}</TableRow></TableHeader><TableBody>{templates.map(template => <TableRow key={template.id}><TableCell>{eventLabels[template.eventType] ?? template.eventType}</TableCell><TableCell>{template.name}</TableCell><TableCell>{new Intl.NumberFormat("fa-IR").format(template.version)}</TableCell><TableCell><StatusBadge tone={template.isActive ? "active" : "inactive"}>{template.isActive ? "فعال" : "غیرفعال"}</StatusBadge></TableCell><TableCell className="min-w-64 max-w-xl whitespace-normal break-words leading-7">{template.body}</TableCell>{actor.role === "ADMIN" && <TableCell><div className="flex flex-wrap items-center gap-2">{!template.isActive && <SmsTemplateActivation id={template.id}/>}<RecordActions recordId={template.id} editAction={<SmsTemplateForm initial={template}/>} canDelete disabledReason="قالب‌های نسخه‌بندی‌شده برای حفظ سوابق قابل حذف نیستند."/></div></TableCell>}</TableRow>)}</TableBody></Table> : <EmptyState title="قالبی ثبت نشده است" description={actor.role === "ADMIN" ? "قالب جدید را برای رویدادهای پیامکی تعریف کنید." : "قالب‌های ثبت‌شده در این بخش نمایش داده می‌شوند."}/ >}
  </PageContainer>;
}
