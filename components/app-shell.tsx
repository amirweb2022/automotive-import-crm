"use client";

import { usePathname } from "next/navigation";
import { AppNavigation } from "@/components/app-navigation";
import { ToastProvider } from "@/components/ui/toast-provider";

type Employee = { fullName: string; role: string } | null;
export const isPublicTrackingPath = (pathname: string) => pathname.startsWith("/track/");
export function AppShell({ children, employee }: Readonly<{ children: React.ReactNode; employee: Employee }>) {
  const pathname = usePathname();
  const isPublicTracking = isPublicTrackingPath(pathname);
  return <ToastProvider>{!isPublicTracking && employee ? <AppNavigation employee={employee}>{children}</AppNavigation> : children}</ToastProvider>;
}
