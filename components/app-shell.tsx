import { getCurrentEmployee } from "@/lib/auth";
import { AppNavigation } from "@/components/app-navigation";
import { ToastProvider } from "@/components/ui/toast-provider";

export async function AppShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const employee = await getCurrentEmployee();
  return <ToastProvider>{employee ? <AppNavigation employee={{ fullName: employee.fullName, role: employee.role }}>{children}</AppNavigation> : children}</ToastProvider>;
}
