"use client";

import { useState } from "react";
import { Bell, ChevronDown, LayoutDashboard, Menu, PackageSearch, Settings, X } from "lucide-react";
import Link from "next/link";

const navItems = [
  { label: "نمای کلی", icon: LayoutDashboard, href: "/" },
  { label: "خودروها", icon: PackageSearch, href: "/vehicles" },
  { label: "تنظیمات", icon: Settings, href: "#" },
];

export function AppShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="app-frame" dir="rtl">
      {menuOpen && (
        <button aria-label="بستن منو" className="scrim" onClick={() => setMenuOpen(false)} />
      )}
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`} aria-label="ناوبری اصلی">
        <div className="brand">
          <span className="brand-mark">ر</span>
          <span>
            <strong>راهبر</strong>
            <small>عملیات واردات خودرو</small>
          </span>
          {menuOpen && (
            <button
              className="icon-button close-menu"
              aria-label="بستن منو"
              onClick={() => setMenuOpen(false)}
            >
              <X size={20} />
            </button>
          )}
        </div>
        <div className="nav-caption">فضای کاری</div>
        <nav aria-label="ناوبری اصلی">
          {navItems.map(({ label, icon: Icon, href }) => (
            <Link
              key={label}
              href={href}
              className="nav-link"
            >
              <Icon size={19} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-footer">
          <span className="avatar">م</span>
          <span className="user-meta">
            <strong>مدیر سامانه</strong>
            <small>حساب کاربری</small>
          </span>
          <ChevronDown size={16} />
        </div>
      </aside>
      <section className="main-column">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            aria-label="باز کردن منو"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={21} />
          </button>
          <div className="breadcrumbs">
            راهبر <span>/</span> خودروها
          </div>
          <div className="top-actions">
            <button className="icon-button notification" aria-label="اعلان‌ها">
              <Bell size={19} />
              <i />
            </button>
            <span className="top-avatar">م</span>
            <span className="top-user">مدیر سامانه</span>
          </div>
        </header>
        <main className="content">{children}</main>
      </section>
    </div>
  );
}
