import { LayoutDashboard, PackageSearch, Users, Ship, Truck, ClipboardList, ContactRound, ShieldCheck, MessageSquareText, ChartNoAxesCombined } from "lucide-react";
import Link from "next/link";
import { getCurrentEmployee } from "@/lib/auth";
import { MobileMenu, ShellControls } from "@/components/shell-controls";

export async function AppShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const employee = await getCurrentEmployee();
  if (!employee) return <>{children}</>;
  const nav = [
    { label: "نمای کلی", icon: LayoutDashboard, href: "/" },
    { label: "گزارش‌های عملیاتی", icon: ChartNoAxesCombined, href: "/reports" },
    ...(employee.role === "ADMIN" ? [{ label: "گزارش مالی", icon: ChartNoAxesCombined, href: "/reports/finance" }] : []),
    { label: "خودروها", icon: PackageSearch, href: "/vehicles" },
    { label: "ورود دسته‌ای", icon: PackageSearch, href: "/vehicles/import" },
    { label: "مشتریان", icon: ContactRound, href: "/customers" },
    { label: "پرونده‌های حمل", icon: ClipboardList, href: "/shipments" },
    { label: "مدیریت ترخیص", icon: ShieldCheck, href: "/clearance" },
    { label: "سفرهای دریایی", icon: Ship, href: "/voyages" },
    { label: "حامل‌ها", icon: Truck, href: "/carriers" },
    { label: "سفرهای زمینی", icon: Truck, href: "/carrier-trips" },
    { label: "رویدادهای پیامک", icon: MessageSquareText, href: "/sms" },
    ...(employee.role === "ADMIN" ? [{ label: "کارمندان", icon: Users, href: "/employees" }] : []),
  ];
  return <div className="app-frame" dir="rtl"><aside className="sidebar" aria-label="ناوبری اصلی"><div className="brand"><span className="brand-mark">ر</span><span><strong>راهبر</strong><small>عملیات واردات خودرو</small></span></div><div className="nav-caption">فضای کاری</div><nav aria-label="ناوبری اصلی">{nav.map(({ label, icon: Icon, href }) => <Link key={href} href={href} className="nav-link"><Icon size={19}/><span>{label}</span></Link>)}</nav><div className="sidebar-footer"><span className="avatar">{employee.fullName.slice(0, 1)}</span><span className="user-meta"><strong>{employee.fullName}</strong><small>{employee.role === "ADMIN" ? "مدیر" : "کارمند"}</small></span><ShellControls/></div></aside><section className="main-column"><header className="topbar"><MobileMenu/><div className="breadcrumbs">راهبر <span>/</span> عملیات</div><div className="top-actions"><span className="top-avatar">{employee.fullName.slice(0, 1)}</span><span className="top-user">{employee.fullName} · {employee.role === "ADMIN" ? "مدیر" : "کارمند"}</span><ShellControls/></div></header><main className="content">{children}</main></section></div>;
}
