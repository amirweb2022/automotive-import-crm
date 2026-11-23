import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";
export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) { return <section className={cn("rounded-[var(--radius-card)] border border-slate-200/90 bg-white p-4 shadow-[var(--shadow-card)] sm:p-6", className)} {...props} />; }
