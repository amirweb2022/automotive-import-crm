import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SmsTemplateForm } from "@/components/sms/template-form";
import { SmsTemplateActivation } from "@/components/sms/template-activation";
export default async function SmsTemplatesPage() { const actor=await requireAuth(); const templates=await prisma.smsTemplate.findMany({orderBy:[{eventType:"asc"},{version:"desc"}]}); return <section className="sms-page" dir="rtl"><h1>قالب‌های پیامک</h1>{actor.role==="ADMIN"&&<SmsTemplateForm/>}<div className="employee-table-wrap"><table className="employee-table"><thead><tr><th>رویداد</th><th>نام</th><th>نسخه</th><th>وضعیت</th><th>متن</th>{actor.role==="ADMIN"&&<th>مدیریت</th>}</tr></thead><tbody>{templates.map(t=><tr key={t.id}><td>{t.eventType}</td><td>{t.name}</td><td>{t.version}</td><td>{t.isActive?"فعال":"غیرفعال"}</td><td>{t.body}</td>{actor.role==="ADMIN"&&<td>{!t.isActive&&<SmsTemplateActivation id={t.id}/>}</td>}</tr>)}</tbody></table></div></section>; }
