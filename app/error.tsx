"use client";

import { Button } from "@/components/ui/button";

export default function ApplicationError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main dir="rtl" className="mx-auto grid min-h-[60vh] w-full max-w-xl content-center gap-4 px-4 py-10 text-center">
      <h1 className="text-xl font-bold text-slate-950">بارگذاری این بخش انجام نشد</h1>
      <p className="text-sm leading-7 text-slate-600">خطایی در دریافت یا نمایش اطلاعات رخ داد. دوباره تلاش کنید.</p>
      <Button type="button" className="mx-auto" onClick={() => reset()}>تلاش دوباره</Button>
    </main>
  );
}
