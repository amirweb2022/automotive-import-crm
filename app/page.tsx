import { requireAuth } from "@/lib/auth";
import { reportsService } from "@/lib/reports/service";
import { reportQuerySchema } from "@/lib/reports/validation";
import { ReportBrowser } from "@/components/reports/report-browser";

export default async function DashboardPage() {
  await requireAuth();
  const initial = await reportsService.getOverview(reportQuerySchema.parse({}));
  return <ReportBrowser initialOverview={initial} />;
}
