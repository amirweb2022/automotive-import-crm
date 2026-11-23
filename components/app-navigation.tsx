"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, PackageSearch, Users, Ship, Truck, ClipboardList, ContactRound, ShieldCheck, MessageSquareText, ChartNoAxesCombined, Menu, X } from "lucide-react";
import { MotionContent } from "@/components/ui/motion-content";
import { Button } from "@/components/ui/button";
import { ShellControls } from "@/components/shell-controls";

type Employee = { fullName: string; role: string };
export function AppNavigation({ children, employee }: React.PropsWithChildren<{ employee: Employee }>) {
  const pathname = usePathname() ?? "/"; const [open, setOpen] = useState(false);
  const nav = [
    { label: "نمای کلی", icon: LayoutDashboard, href: "/" }, { label: "گزارش‌های عملیاتی", icon: ChartNoAxesCombined, href: "/reports" },
    ...(employee.role === "ADMIN" ? [{ label: "گزارش مالی", icon: ChartNoAxesCombined, href: "/reports/finance" }] : []),
    { label: "خودروها", icon: PackageSearch, href: "/vehicles" }, { label: "ورود گروهی", icon: PackageSearch, href: "/vehicles/import" }, { label: "مشتریان", icon: ContactRound, href: "/customers" },
    { label: "پرونده‌های حمل", icon: ClipboardList, href: "/shipments" }, { label: "مدیریت ترخیص", icon: ShieldCheck, href: "/clearance" }, { label: "سفرهای دریایی", icon: Ship, href: "/voyages" },
    { label: "حامل‌ها", icon: Truck, href: "/carriers" }, { label: "سفرهای زمینی", icon: Truck, href: "/carrier-trips" }, { label: "رویدادهای پیامک", icon: MessageSquareText, href: "/sms" },
    ...(employee.role === "ADMIN" ? [{ label: "کارمندان", icon: Users, href: "/employees" }] : []),
  ];
  const sidebar = <aside aria-label="ناوبری اصلی" className={`fixed inset-y-0 right-0 z-50 flex h-full w-72 shrink-0 flex-col border-l border-slate-200 bg-white transition-transform duration-200 motion-reduce:transition-none lg:z-30 ${open ? "translate-x-0" : "translate-x-full lg:translate-x-0"}`}>
    <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5"><span className="grid size-10 place-items-center rounded-xl bg-indigo-600 font-bold text-white">ر</span><span className="grid"><strong className="text-lg text-slate-950">راهبر</strong><small className="text-xs text-slate-500">عملیات واردات خودرو</small></span></div>
    <p className="px-5 pb-2 pt-5 text-xs font-semibold text-slate-400">فضای کاری</p><nav aria-label="ناوبری اصلی" className="grid gap-1 px-3">{nav.map(({ label, icon: Icon, href }) => { const active = href === "/" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`); return <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined} className={`flex min-h-11 min-w-0 items-center gap-3 rounded-lg border border-transparent px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${active ? "border-indigo-200 bg-indigo-50 text-indigo-800 shadow-sm" : "text-slate-600 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-950"}`}><Icon size={18} aria-hidden="true"/><span className="min-w-0 flex-1 text-start leading-6">{label}</span></Link>; })}</nav>
    <div className="mt-auto flex items-center gap-3 border-t border-slate-100 p-4"><span className="grid size-9 place-items-center rounded-full bg-slate-100 font-semibold text-slate-700">{employee.fullName.slice(0, 1)}</span><span className="grid min-w-0 flex-1"><strong className="truncate text-sm">{employee.fullName}</strong><small className="text-xs text-slate-500">{employee.role === "ADMIN" ? "مدیر" : "کارمند"}</small></span><ShellControls/></div>
  </aside>;
  return <div className="min-h-screen bg-slate-50 text-slate-900" dir="rtl">{open && <button className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden" aria-label="بستن منو" onClick={() => setOpen(false)} />}{sidebar}<section className="min-w-0 lg:pr-72"><header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6"><Button variant="ghost" size="sm" className="lg:hidden" aria-label={open ? "بستن منو" : "باز کردن منو"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={20}/> : <Menu size={20}/>}</Button><span className="text-sm font-semibold text-slate-700">راهبر <span className="px-1 text-slate-300">/</span> عملیات</span><span className="mr-auto hidden text-sm text-slate-500 sm:inline">{employee.fullName}</span></header><MotionContent className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">{children}</MotionContent></section></div>;
}

