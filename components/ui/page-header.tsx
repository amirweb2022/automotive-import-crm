import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type PageHeaderProps = {
  title: string;
  eyebrow?: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
};

export function PageHeader({ title, eyebrow, description, actions, className }: PageHeaderProps) {
  return (
    <header
      dir="rtl"
      className={cn(
        "flex flex-col gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-end sm:justify-between sm:gap-6",
        className,
      )}
    >
      <div className="grid min-w-0 gap-1.5">
        {eyebrow && <p className="text-xs font-bold tracking-wide text-indigo-700">{eyebrow}</p>}
        <h1 className="text-2xl font-bold leading-tight tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
        {description && <p className="max-w-3xl text-sm leading-7 text-slate-600">{description}</p>}
      </div>
      {actions && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">{actions}</div>}
    </header>
  );
}

export function PageContainer({ children, className }: { children: ReactNode; className?: string }) {
  return <main dir="rtl" className={cn("mx-auto grid w-full max-w-7xl gap-6", className)}>{children}</main>;
}
