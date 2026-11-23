import type { SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { controlClassName } from "@/components/ui/input";
export function Select({ className, dir = "rtl", ...props }: SelectHTMLAttributes<HTMLSelectElement>) { return <select dir={dir} className={cn(controlClassName, "cursor-pointer", className)} {...props} />; }
