"use client";

import { useEffect, useState } from "react";

export type CaseOption = { id: string; identifier: string; status?: string; lifecycle?: string; vesselName?:string|null;partNumber?:string|null; vehicle: { identifier: string; vin: string; manufacturer: string | null; model: string | null } };

export function CaseMultiSelector({ name, label, initialSelection = [], endpoint = "/api/transport-select/cases" }: { name: string; label: string; initialSelection?: CaseOption[]; endpoint?: string }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CaseOption[]>([]);
  const [selected, setSelected] = useState<CaseOption[]>(initialSelection);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setBusy(true); setError("");
      try {
        const response = await fetch(`${endpoint}?q=${encodeURIComponent(query)}&page=1`);
        const result = await response.json();
        if (!response.ok) throw new Error();
        if (active) setResults((result.data.items as CaseOption[]).filter(item => !selected.some(chosen => chosen.id === item.id)));
      } catch { if (active) setError("دریافت فهرست خودروها انجام نشد."); }
      finally { if (active) setBusy(false); }
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [endpoint, query, selected]);
  return <div className="grid gap-2 text-sm font-medium text-slate-700">
    <label className="grid gap-2">{label}<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="جست‌وجو بر اساس شماره شاسی" autoComplete="off" className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus-visible:border-indigo-500 focus-visible:ring-4 focus-visible:ring-indigo-100" /></label>
    {selected.length > 0 && <ul aria-label="پرونده‌های انتخاب‌شده" className="grid gap-2">{selected.map(item => <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-indigo-50 px-3 py-2"><span><bdi>{item.identifier}</bdi> · <bdi>{item.vehicle.identifier}</bdi> · <bdi>{item.vehicle.vin}</bdi> · نام کشتی: {item.vesselName ?? "تعیین نشده"} · پارت: {item.partNumber ? `پارت ${BigInt(item.partNumber).toLocaleString("fa-IR")}` : "تعیین نشده"}</span><button type="button" aria-label="حذف" className="font-semibold text-indigo-800 underline" onClick={() => setSelected(items => items.filter(value => value.id !== item.id))}>حذف</button><input type="hidden" name={name} value={item.id} /></li>)}</ul>}
    {busy && <p role="status">در حال جست‌وجو…</p>}{error && <p role="alert">{error}</p>}
    {!busy && !error && <ul role="listbox" aria-label="پرونده‌های حمل" className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white">{results.map(item => <li key={item.id}><button type="button" role="option" aria-selected="false" className="w-full px-3 py-2 text-start hover:bg-indigo-50 focus-visible:outline-indigo-600" onClick={() => { setSelected(items => items.some(value => value.id === item.id) ? items : [...items, item]); setQuery(""); }}><span><bdi>{item.identifier}</bdi> · <bdi>{item.vehicle.identifier}</bdi> · <bdi>{item.vehicle.vin}</bdi> · {item.vehicle.manufacturer ?? ""} {item.vehicle.model ?? ""} · نام کشتی: {item.vesselName ?? "تعیین نشده"} · پارت: {item.partNumber ? `پارت ${BigInt(item.partNumber).toLocaleString("fa-IR")}` : "تعیین نشده"}</span></button></li>)}</ul>}
  </div>;
}
