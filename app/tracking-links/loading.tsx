import { Card } from "@/components/ui/card";

export default function TrackingLinksLoading() {
  return <main dir="rtl" className="mx-auto grid w-full max-w-7xl gap-6 p-4 sm:p-6 lg:p-8" aria-busy="true">
    <Card role="status" className="animate-pulse py-8 text-center text-sm text-slate-600 motion-reduce:animate-none">در حال دریافت لینک‌های رهگیری…</Card>
  </main>;
}
