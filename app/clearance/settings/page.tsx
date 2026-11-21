import { requireAdmin } from "@/lib/auth";
import { clearanceService } from "@/lib/clearance/service";
import { StepDefinitionForm } from "@/components/clearance/actions";
export const dynamic = "force-dynamic";
export default async function ClearanceSettingsPage(){await requireAdmin();const steps=await clearanceService.definitions();return <section className="vehicle-page" dir="rtl"><div className="page-heading"><div><p className="eyebrow">تنظیمات</p><h1>مراحل ترخیص</h1><p className="subtitle">تغییرات فقط بر فرآیندهای جدید اثر می‌گذارد.</p></div></div><article className="details-card"><h2>افزودن مرحله</h2><StepDefinitionForm/></article><article className="details-card"><h2>مراحل تعریف‌شده</h2>{steps.length?steps.map(s=><section key={s.id} className="details-card"><p>{s.isActive?"فعال":"غیرفعال"} · {s.isRequired?"الزامی":"اختیاری"}</p><StepDefinitionForm step={s}/></section>):<p>هنوز مرحله‌ای تعریف نشده است.</p>}</article></section>}
