import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { getCurrentEmployee } from "@/lib/auth";

const vazirmatn = localFont({
  src: "../public/fonts/Vazirmatn.woff2",
  variable: "--font-vazirmatn",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: "راهبر | عملیات واردات خودرو",
  description: "سامانه مدیریت عملیات واردات خودرو",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const employee = await getCurrentEmployee();
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable}>
      <body>
        <AppShell employee={employee ? { fullName: employee.fullName, role: employee.role } : null}>{children}</AppShell>
      </body>
    </html>
  );
}
