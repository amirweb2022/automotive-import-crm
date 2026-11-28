"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { InputHTMLAttributes, ChangeEvent } from "react";
import { formatMoneyInput, moneyInputCaret } from "@/lib/money-input";
import { controlClassName } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type MoneyInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "defaultValue"> & {
  defaultValue?: string | number;
};

export function MoneyInput({ defaultValue = "", className, onChange, ...props }: MoneyInputProps) {
  const [value, setValue] = useState(() => formatMoneyInput(String(defaultValue)));
  const inputRef = useRef<HTMLInputElement>(null);
  const caretRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (caretRef.current !== null && inputRef.current) {
      inputRef.current.setSelectionRange(caretRef.current, caretRef.current);
      caretRef.current = null;
    }
  }, [value]);

  function change(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const selection = input.selectionStart ?? input.value.length;
    const prefix = input.value.slice(0, selection);
    const logicalCharacters = prefix.replace(/[٬,]/g, "").length;
    const next = formatMoneyInput(input.value);
    caretRef.current = moneyInputCaret(next, logicalCharacters);
    setValue(next);
    onChange?.(event);
  }

  return <input {...props} ref={inputRef} type="text" inputMode="decimal" dir="ltr" value={value} onChange={change} className={cn(controlClassName, "text-left tabular-nums", className)} />;
}
