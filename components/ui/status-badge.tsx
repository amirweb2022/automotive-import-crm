import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
const tones: Record<string, string> = { active: "border-emerald-200 bg-emerald-50 text-emerald-800", paid: "border-emerald-200 bg-emerald-50 text-emerald-800", completed: "border-emerald-200 bg-emerald-50 text-emerald-800", failed: "border-rose-200 bg-rose-50 text-rose-800", inactive: "border-slate-200 bg-slate-100 text-slate-700", pending: "border-amber-200 bg-amber-50 text-amber-900" };
export function StatusBadge({ children, tone }: { children: React.ReactNode; tone?: string }) { const key = tone ?? String(children).toLowerCase(); return <Badge className={cn("whitespace-normal", tones[key] ?? "border-indigo-200 bg-indigo-50 text-indigo-800")}>{children}</Badge>; }
