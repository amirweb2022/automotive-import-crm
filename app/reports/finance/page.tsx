import { requireAdmin } from "@/lib/auth";
import { FinanceReport } from "@/components/reports/finance-report";
export default async function FinancePage() { await requireAdmin(); return <main className="vehicle-page" dir="rtl"><FinanceReport/></main>; }
