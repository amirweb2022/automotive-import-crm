import { getCurrentEmployee } from "@/lib/auth";
import { AppNavigation } from "@/components/app-navigation";

export async function AppShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const employee = await getCurrentEmployee();
  if (!employee) return <>{children}</>;
  return <AppNavigation employee={{ fullName: employee.fullName, role: employee.role }}>{children}</AppNavigation>;
}
