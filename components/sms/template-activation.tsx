"use client";
import { useState } from "react";
export function SmsTemplateActivation({ id }: { id: string }) {
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function activate() {
    setError(""); setBusy(true);
    try {
      const response = await fetch(`/api/sms/templates/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "activate" }) });
      if (!response.ok) { const json = await response.json(); setError(json.error?.message ?? "فعال‌سازی قالب انجام نشد."); return; }
      location.reload();
    } catch { setError("ارتباط با سرور برقرار نشد. دوباره تلاش کنید."); }
    finally { setBusy(false); }
  }
  return <div><button type="button" className="secondary-button" disabled={busy} onClick={() => void activate()}>{busy ? "در حال فعال‌سازی…" : "فعال‌سازی نسخه"}</button>{error && <p role="alert">{error}</p>}</div>;
}
