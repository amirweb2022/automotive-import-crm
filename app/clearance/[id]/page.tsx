import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { clearanceService } from "@/lib/clearance/service";
import { StepAction, CompleteClearanceButton, ClearanceEditor } from "@/components/clearance/actions";
export const dynamic = "force-dynamic";
export default async function ClearanceDetailPage({ params }: PageProps<"/clearance/[id]">) { await requireAuth(); const { id } = await params; const p = await clearanceService.get(id); if (!p) notFound(); const employees=await clearanceService.employees(); const done=p.steps.filter(s=>s.completedAt).length;
return <section className="vehicle-page" dir="rtl"><div className="page-heading"><div><p className="eyebrow"><Link href="/clearance">مدیریت ترخیص</Link> / جزئیات</p><h1>ترخیص {p.shipmentCase.vehicle.manufacturer} {p.shipmentCase.vehicle.model}</h1><p className="subtitle">پرونده {p.shipmentCaseId} · {done.toLocaleString("fa-IR")} از {p.steps.length.toLocaleString("fa-IR")} مرحله</p></div><Link className="secondary-button" href={`/shipments/${p.shipmentCaseId}`}>مشاهده پرونده حمل</Link></div>
<article className="details-card"><h2>مسئول و یادداشت‌ها</h2><p>مسئول فعلی: {p.assignedEmployee?.fullName ?? "تعیین نشده"}</p>{!p.completedAt&&<ClearanceEditor processId={p.id} employeeId={p.assignedEmployeeId} notes={p.notes} employees={employees}/>}<p>{p.notes || "یادداشتی ثبت نشده است."}</p></article><article className="details-card"><h2>مراحل ترخیص</h2><ol className="timeline">{p.steps.map(s=><li key={s.id}><h3>{s.name} {s.isRequired ? "(الزامی)" : "(اختیاری)"}</h3><p>{s.description || "بدون توضیحات"}</p><p>{s.completedAt ? `تکمیل‌شده · ${s.completedBy?.fullName ?? ""}` : s.startedAt ? "در حال انجام" : "شروع‌نشده"}</p>{s.notes&&<p>یادداشت: {s.notes}</p>}<div className="form-actions">{!s.startedAt&&<StepAction processId={p.id} stepId={s.id} action="start"/>}{s.startedAt&&!s.completedAt&&<StepAction processId={p.id} stepId={s.id} action="complete"/>}</div></li>)}</ol>{!p.completedAt&&<CompleteClearanceButton processId={p.id} disabled={p.steps.some(s=>s.isRequired&&(!s.startedAt||!s.completedAt))}/>}{p.completedAt&&<p role="status">ترخیص در {new Intl.DateTimeFormat("fa-IR",{dateStyle:"long",timeStyle:"short",timeZone:"Asia/Tehran"}).format(p.completedAt)} تکمیل شد.</p>}</article>
<article className="details-card"><h2>تاریخچه فعالیت</h2>{p.history.length?<ol className="timeline">{p.history.map(h=><li key={h.id}><strong>{historyLabel[h.action]??h.action}</strong><p>{h.actor.fullName} · {new Intl.DateTimeFormat("fa-IR",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Tehran"}).format(h.occurredAt)}</p></li>)}</ol>:<p>سابقه‌ای ثبت نشده است.</p>}</article></section> }
const historyLabel:Record<string,string>={PROCESS_STARTED:"شروع فرآیند",PROCESS_UPDATED:"به‌روزرسانی اطلاعات",STEP_STARTED:"شروع مرحله",STEP_COMPLETED:"تکمیل مرحله",PROCESS_COMPLETED:"تکمیل ترخیص"};




