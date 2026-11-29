"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type ToastTone = "success" | "error" | "info";
type ToastContextValue = { success: (message: string) => void; error: (message: string) => void; info: (message: string) => void };
const ToastContext = createContext<ToastContextValue>({ success: () => {}, error: () => {}, info: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((next: string, tone: ToastTone) => {
    setToast({ message: next, tone });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 5000);
  }, []);
  const success = useCallback((message: string) => show(message, "success"), [show]);
  const error = useCallback((message: string) => show(message, "error"), [show]);
  const info = useCallback((message: string) => show(message, "info"), [show]);
  const styles = { success: "border-emerald-200 bg-emerald-50 text-emerald-900", error: "border-rose-200 bg-rose-50 text-rose-900", info: "border-indigo-200 bg-indigo-50 text-indigo-900" };

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return <ToastContext.Provider value={{ success, error, info }}>
    {children}
    <div className="pointer-events-none fixed inset-x-4 top-4 z-[100] flex justify-center" dir="rtl" aria-live="polite" aria-atomic="true">
      {toast && <p role={toast.tone === "error" ? "alert" : "status"} className={`pointer-events-auto rounded-xl border px-5 py-3 text-sm font-semibold shadow-lg ${styles[toast.tone]}`}>{toast.message}</p>}
    </div>
  </ToastContext.Provider>;
}

export function useToast() {
  return useContext(ToastContext);
}
