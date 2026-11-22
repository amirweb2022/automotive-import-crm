import { requireAuth } from "@/lib/auth";
import { ReportBrowser } from "@/components/reports/report-browser";

export default async function ReportsPage() {
  await requireAuth();
  return <ReportBrowser />;
}
