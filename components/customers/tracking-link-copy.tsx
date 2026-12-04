"use client";
import { useState } from "react";
export function TrackingLinkCopy({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window === "undefined" ? `/track/${token}` : `${window.location.origin}/track/${token}`;
  return <div className="mt-4 flex flex-wrap items-center gap-2" dir="rtl">
    <a className="break-all text-sm text-indigo-700 underline" href={`/track/${token}`} dir="ltr">پیوند پیگیری مشتری</a>
    <button className="min-h-10 rounded-lg border px-3 text-sm" type="button" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); }}>{copied ? "کپی شد" : "کپی پیوند"}</button>
  </div>;
}
