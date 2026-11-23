import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
export const controlClassName = "h-11 w-full rounded-[var(--radius-control)] border border-slate-300 bg-white px-3.5 py-2 text-sm leading-6 text-slate-900 shadow-[var(--shadow-control)] outline-none transition-[border-color,box-shadow,background-color] placeholder:text-slate-400 hover:border-slate-400 focus-visible:border-indigo-500 focus-visible:ring-4 focus-visible:ring-indigo-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-500 read-only:cursor-default read-only:bg-slate-50 aria-invalid:border-rose-500 aria-invalid:ring-4 aria-invalid:ring-rose-100";
type InputProps = InputHTMLAttributes<HTMLInputElement> & { leadingIcon?: ReactNode; trailingIcon?: ReactNode };
export function Input({ className, dir = "rtl", leadingIcon, trailingIcon, ...props }: InputProps) {
  if (!leadingIcon && !trailingIcon) return <input {...props} dir={dir} className={cn(controlClassName, className)} />;
  return <span className="relative block w-full">{leadingIcon && <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400">{leadingIcon}</span>}<input {...props} dir={dir} className={cn(controlClassName, leadingIcon && "ps-10", trailingIcon && "pe-10", className)} />{trailingIcon && <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-slate-400">{trailingIcon}</span>}</span>;
}
export function Textarea({ className, dir = "rtl", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea {...props} dir={dir} className={cn(controlClassName, "min-h-24 resize-y", className)} />; }
