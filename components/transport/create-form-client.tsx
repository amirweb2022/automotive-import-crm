"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type FormKind = "cases" | "voyages" | "carriers" | "trips";
type FormConfig = { title: string; endpoint: string; fields: readonly (readonly [string, string, string?])[] };
const destinations = ["Jolfa", "Amirabad", "Bandar Anzali", "Khorramshahr", "Kish", "Qeshm"] as const;

export function CreateFormClient({ kind, config }: { kind: FormKind; config: FormConfig }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setFieldErrors({});
    const values = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {};
    for (const [name] of config.fields) {
      const value = String(values.get(name) ?? "").trim();
      if (name === "capacity") payload[name] = Number(value);
      else if (name === "estimatedArrivalAt" && kind === "cases") payload[name] = value ? new Date(value).toISOString() : null;
      else if (["estimatedDepartureAt", "estimatedArrivalAt", "plannedDepartureAt"].includes(name)) payload[name] = value ? new Date(value).toISOString() : "";
      else if (name === "notes" || name === "driverPhone") payload[name] = value || null;
      else payload[name] = value;
    }
    try {
      const response = await fetch(config.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const issues = result.error?.details;
        if (issues && typeof issues === "object") {
          const mapped: Record<string, string> = {};
          for (const [name, messages] of Object.entries(issues)) if (Array.isArray(messages) && messages.length) mapped[name] = "????? ??????? ????? ????.";
          setFieldErrors(mapped);
          setError("????? ??????? ???????? ?? ????? ????.");
        } else setError("??? ??????? ????? ???. ????? ?????? ???? ????.");
        return;
      }
      const item = result.data;
      const target = kind === "cases" ? `/shipments/${item.id}` : kind === "voyages" ? `/voyages/${item.id}` : kind === "carriers" ? `/carriers/${item.id}` : `/carrier-trips/${item.id}`;
      router.push(target);
      router.refresh();
    } catch {
      setError("?????? ?? ?????? ?????? ???. ????? ?????? ???? ????.");
    } finally { setBusy(false); }
  }
  return <section className="vehicle-page" dir="rtl"><h1>{config.title}</h1><form className="details-card transport-form" onSubmit={submit} aria-busy={busy}>
    {config.fields.map(([name,title,type]) => <label key={name} className="form-field"><span>{title}</span>{type === "textarea" ? <textarea name={name} rows={4}/> : type === "select" || type === "responsibility" ? <select name={name} required={type === "select"} defaultValue=""><option value="" disabled>???? ?? ?????? ????</option>{(type === "responsibility" ? [{ value: "CUSTOMER", label: "مشتری" }, { value: "COMPANY", label: "شرکت" }] : destinations.map(value => ({ value, label: value }))).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : <input name={name} type={type || "text"} required={!(kind === "cases" && (name === "estimatedArrivalAt" || name === "clearanceResponsibility")) && !(kind === "carriers" && name === "driverPhone")}/ >}{fieldErrors[name] && <span className="field-error" role="alert">{fieldErrors[name]}</span>}</label>)}
    {error && <p role="alert" className="form-alert">{error}</p>}<button className="primary-button" disabled={busy}>{busy ? "?? ??? ????" : "??? ???????"}</button>
  </form></section>;
}
