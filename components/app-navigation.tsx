"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, PackageSearch, Users, Ship, Truck, ClipboardList, ContactRound, ShieldCheck, MessageSquareText, ChartNoAxesCombined, Menu, X, PanelRightClose, PanelRightOpen, WalletCards } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShellControls } from "@/components/shell-controls";
import { isFeatureEnabled, type OperationalFeature } from "@/lib/features";

type Employee = { fullName: string; role: string };
type NavItem = { label: string; icon: typeof LayoutDashboard; href: string; feature?: OperationalFeature };

export function AppNavigation({ children, employee }: React.PropsWithChildren<{ employee: Employee }>) {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const sections: { title: string; items: NavItem[] }[] = [
    { title: "نمای کلی", items: [{ label: "داشبورد", icon: LayoutDashboard, href: "/" }, { label: "گزارش‌های عملیاتی", icon: ChartNoAxesCombined, href: "/reports" }] },
    { title: "خودرو و مشتری", items: [{ label: "خودروها", icon: PackageSearch, href: "/vehicles" }, { label: "ورود گروهی", icon: PackageSearch, href: "/vehicles/import" }, { label: "مشتریان", icon: ContactRound, href: "/customers" }] },
    { title: "حمل و ترخیص", items: [{ label: "پرونده‌های حمل", icon: ClipboardList, href: "/shipments" }, { label: "سفرهای دریایی", icon: Ship, href: "/voyages", feature: "seaVoyages" }, { label: "حامل‌ها", icon: Truck, href: "/carriers", feature: "carriers" }, { label: "سفرهای زمینی", icon: Truck, href: "/carrier-trips", feature: "landTrips" }, { label: "مدیریت ترخیص", icon: ShieldCheck, href: "/clearance" }] },
    { title: "مالی و پیامک", items: [{ label: "دسته‌بندی هزینه", icon: WalletCards, href: "/cost-categories" }, { label: "رویدادهای پیامک", icon: MessageSquareText, href: "/sms" }, ...(employee.role === "ADMIN" ? [{ label: "گزارش مالی", icon: ChartNoAxesCombined, href: "/reports/finance" }] : [])] },
    ...(employee.role === "ADMIN" ? [{ title: "مدیریت سامانه", items: [{ label: "کارمندان", icon: Users, href: "/employees" }] }] : []),
  ];
  const sidebar = <aside aria-label="ناوبری اصلی" className={`fixed inset-y-0 right-0 z-50 flex h-full shrink-0 flex-col border-l border-slate-200 bg-white transition-[width,transform] duration-200 motion-reduce:transition-none lg:z-30 ${open ? "translate-x-0" : "translate-x-full lg:translate-x-0"} ${collapsed ? "w-72 lg:w-20" : "w-72"}`}>
    <div className={`flex min-h-20 shrink-0 items-center gap-3 border-b border-slate-100 px-5 py-5 ${collapsed ? "lg:justify-center lg:px-2" : ""}`}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-600 font-bold text-white">ر</span><span className={`${collapsed ? "lg:hidden" : ""} grid`}><strong className="text-lg text-slate-950">راهبر</strong><small className="text-xs text-slate-500">عملیات واردات خودرو</small></span></div>
    <nav aria-label="ناوبری اصلی" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">
      {sections.map(section => <details key={section.title} open className="mb-2 last:mb-0">
        <summary className={`cursor-pointer list-none rounded-lg px-3 py-2 text-xs font-semibold text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${collapsed ? "lg:hidden" : ""}`}>{section.title}</summary>
        <div className="grid gap-1">
          {section.items.map(({ label, icon: Icon, href, feature }) => {
            const disabled = feature !== undefined && !isFeatureEnabled(feature);
            const active = href === "/" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
            const className = `flex min-h-11 min-w-0 items-center gap-3 rounded-lg border border-transparent px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${collapsed ? "lg:justify-center lg:px-2" : ""} ${disabled ? "cursor-not-allowed text-slate-400" : active ? "border-indigo-200 bg-indigo-50 text-indigo-800 shadow-sm" : "text-slate-600 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-950"}`;
            if (disabled) return <button key={href} type="button" disabled aria-disabled="true" title={collapsed ? `${label}، به‌زودی` : undefined} aria-label={collapsed ? `${label}، به‌زودی` : undefined} className={className}><Icon size={18} aria-hidden="true"/><span className={`min-w-0 flex-1 text-start leading-6 ${collapsed ? "lg:hidden" : ""}`}>{label}</span><span className={`shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ${collapsed ? "lg:hidden" : ""}`}>به‌زودی</span></button>;
            return <Link key={href} href={href} title={collapsed ? label : undefined} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined} aria-label={collapsed ? label : undefined} className={className}><Icon size={18} aria-hidden="true"/><span className={`min-w-0 flex-1 text-start leading-6 ${collapsed ? "lg:hidden" : ""}`}>{label}</span></Link>;
          })}
        </div>
      </details>)}
    </nav>
    <div className={`flex shrink-0 items-center gap-3 border-t border-slate-100 bg-white p-4 ${collapsed ? "lg:justify-center lg:px-2" : ""}`}><span className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100 font-semibold text-slate-700">{employee.fullName.slice(0, 1)}</span><span className={`${collapsed ? "lg:hidden" : ""} grid min-w-0 flex-1`}><strong className="truncate text-sm">{employee.fullName}</strong><small className="text-xs text-slate-500">{employee.role === "ADMIN" ? "مدیر" : "کارمند"}</small></span><ShellControls/></div>
  </aside>;
  return <div className="min-h-screen bg-slate-50 text-slate-900" dir="rtl">{open && <button className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden" aria-label="بستن منو" onClick={() => setOpen(false)} />}{sidebar}<section className={`min-w-0 transition-[padding] ${collapsed ? "lg:pr-20" : "lg:pr-72"}`}><header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6"><Button variant="ghost" size="sm" className="lg:hidden" aria-label={open ? "بستن منو" : "باز کردن منو"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={20}/> : <Menu size={20}/>}</Button><Button variant="ghost" size="sm" className="hidden lg:inline-flex" aria-label={collapsed ? "گسترش نوار کناری" : "جمع‌کردن نوار کناری"} aria-expanded={!collapsed} onClick={() => setCollapsed(value => !value)}>{collapsed ? <PanelRightOpen size={18}/> : <PanelRightClose size={18}/>}</Button><span className="text-sm font-semibold text-slate-700">راهبر <span className="px-1 text-slate-300">/</span> عملیات</span><span className="mr-auto hidden text-sm text-slate-500 sm:inline">{employee.fullName}</span></header><main className="app-content-enter mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">{children}</main></section></div>;
}
