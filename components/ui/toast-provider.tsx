"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type ToastContextValue = { success: (message: string) => void };
const ToastContext = createContext<ToastContextValue>({ success: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const success = useCallback((next: string) => {
    setMessage(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), 5000);
  }, []);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return <ToastContext.Provider value={{ success }}>
    {children}
    <div className="pointer-events-none fixed inset-x-4 top-4 z-[100] flex justify-center" dir="rtl" aria-live="polite" aria-atomic="true">
      {message && <p role="status" className="pointer-events-auto rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-900 shadow-lg">{message}</p>}
    </div>
  </ToastContext.Provider>;
}

export function useToast() {
  return useContext(ToastContext);
}
