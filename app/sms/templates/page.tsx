import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SmsTemplateForm } from "@/components/sms/template-form";
import { SmsTemplateActivation } from "@/components/sms/template-activation";
const eventLabels: Record<string, string> = { LOADED_ON_VESSEL: "بارگیری روی کشتی", AT_SEA: "حرکت دریایی", UNLOADED_AT_LENGEH: "تخلیه در بندر لنگه", WAITING_FOR_CARRIER: "آماده حمل زمینی", IN_TRANSIT_TO_DESTINATION: "حرکت به مقصد", ARRIVED_BEHIND_FENCE: "ورود به محوطه گمرکی", IN_CLEARANCE: "آغاز ترخیص", CLEARED: "پایان ترخیص" };
export default async function SmsTemplatesPage() {
  const actor = await requireAuth();
  const templates = await prisma.smsTemplate.findMany({ orderBy: [{ eventType: "asc" }, { version: "desc" }] });
  return <section className="sms-page" dir="rtl"><div className="page-heading"><div><p className="eyebrow">مدیریت محتوای پیامک</p><h1>قالب‌های پیامک</h1><p className="subtitle">نسخه‌ها حفظ می‌شوند؛ متن فقط با اقدام صریح مدیر فعال می‌شود.</p></div></div>
    {actor.role === "ADMIN" && <SmsTemplateForm/>}
    {templates.length ? <div className="employee-table-wrap"><table className="employee-table"><thead><tr><th>رویداد</th><th>نام</th><th>نسخه</th><th>وضعیت</th><th>متن قالب</th>{actor.role === "ADMIN" && <th>مدیریت</th>}</tr></thead><tbody>{templates.map(template => <tr key={template.id}><td>{eventLabels[template.eventType] ?? template.eventType}</td><td>{template.name}</td><td>{new Intl.NumberFormat("fa-IR").format(template.version)}</td><td><span className={`status-badge ${template.isActive ? "status-active" : "status-inactive"}`}>{template.isActive ? "فعال" : "غیرفعال"}</span></td><td className="sms-template-body">{template.body}</td>{actor.role === "ADMIN" && <td>{!template.isActive && <SmsTemplateActivation id={template.id}/>}</td>}</tr>)}</tbody></table></div> : <p className="empty-state">قالبی ثبت نشده است.</p>}
  </section>;
}
