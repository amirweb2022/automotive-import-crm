import { ArrowUpLeft, CarFront, CircleHelp, Clock3, PackageCheck, Ship } from "lucide-react";
import Link from "next/link";
import { requireAuth } from "@/lib/auth";

export default async function DashboardPage() {
  await requireAuth();
  return (
    <div className="dashboard" dir="rtl">
      <div className="page-heading">
        <div>
          <p className="eyebrow">چهارشنبه، ۲۹ آبان ۱۴۰۵</p>
          <h1>نمای کلی عملیات</h1>
          <p className="subtitle">وضعیت جاری فرایندهای واردات خودرو</p>
        </div>
        <Link className="help-button" href="/vehicles">
          <CircleHelp size={17} /> راهنمای سامانه
        </Link>
      </div>
      <section className="welcome-panel">
        <div className="welcome-copy">
          <span className="welcome-icon">
            <CarFront size={23} />
          </span>
          <div>
            <h2>به فضای کاری راهبر خوش آمدید</h2>
            <p>خلاصه عملیات و پیگیری‌های روزانه در این بخش نمایش داده می‌شود.</p>
          </div>
        </div>
        <span className="setup-tag">آماده راه‌اندازی</span>
      </section>
      <section className="section-title"><div><h2>مدیریت خودروها</h2><p>مشاهده و ثبت اطلاعات پایه خودروها</p></div><Link className="period-button" href="/vehicles">رفتن به فهرست خودروها</Link></section>
      <div className="section-title">
        <div>
          <h2>نمای سریع</h2>
          <p>با شروع ثبت عملیات، آمار این بخش به‌روز خواهد شد.</p>
        </div>
        <button className="period-button">
          همه زمان‌ها <ArrowUpLeft size={15} />
        </button>
      </div>
      <section className="metric-grid" aria-label="خلاصه وضعیت عملیات">
        <Metric title="در انتظار تخلیه" icon={<Ship size={19} />} tone="blue" />
        <Metric title="در انتظار حمل" icon={<Clock3 size={19} />} tone="amber" />
        <Metric title="رسیده به مقصد" icon={<PackageCheck size={19} />} tone="green" />
        <Metric title="خودروهای ثبت‌شده" icon={<CarFront size={19} />} tone="slate" />
      </section>
      <section className="empty-panel">
        <span className="empty-icon">
          <PackageCheck size={23} />
        </span>
        <h2>هنوز داده‌ای برای نمایش وجود ندارد</h2>
        <p>پس از راه‌اندازی عملیات، آخرین فعالیت‌ها و وضعیت خودروها در اینجا دیده می‌شود.</p>
      </section>
      <footer className="page-footer">
        راهبر <span>·</span> نسخه آغازین سامانه
      </footer>
    </div>
  );
}

function Metric({ title, icon, tone }: { title: string; icon: React.ReactNode; tone: string }) {
  return (
    <article className="metric-card">
      <span className={`metric-icon ${tone}`}>{icon}</span>
      <span className="metric-title">{title}</span>
      <strong className="metric-value">—</strong>
      <span className="metric-note">پس از ثبت اطلاعات نمایش داده می‌شود</span>
    </article>
  );
}
