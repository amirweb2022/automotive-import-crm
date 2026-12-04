"use client";

import { useState, useSyncExternalStore } from "react";
import { customerTrackingUrl } from "@/lib/customers/tracking-link-url";

const subscribeToOrigin = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

export function TrackingLinkUrl({ token }: { token: string }) {
  const origin = useSyncExternalStore(subscribeToOrigin, getOrigin, getServerOrigin);
  const url = customerTrackingUrl(token, origin || undefined);
  return <a className="break-all text-sm text-indigo-700 underline" href={url} dir="ltr">{url}</a>;
}

export function TrackingLinkCopy({ token, showLink = true }: { token: string; showLink?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);

  async function copy() {
    setCopied(false);
    setError(false);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
      await navigator.clipboard.writeText(customerTrackingUrl(token, window.location.origin));
      setCopied(true);
    } catch {
      setError(true);
    }
  }

  return <div className="grid justify-items-start gap-1" dir="rtl">
    {showLink && <TrackingLinkUrl token={token} />}
    <button className="inline-flex min-h-10 items-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" type="button" onClick={copy}>کپی لینک</button>
    {copied && <span role="status" className="text-xs text-emerald-700">لینک رهگیری کپی شد</span>}
    {error && <span role="alert" className="text-xs text-rose-700">کپی لینک انجام نشد. دسترسی مرورگر به کلیپ‌بورد را بررسی کنید.</span>}
  </div>;
}
