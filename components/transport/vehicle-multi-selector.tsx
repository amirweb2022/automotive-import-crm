"use client";

import { useEffect, useState } from "react";
import { formatManufacturingYear } from "@/lib/vehicles/presentation";

type VehicleOption = { id: string; vin: string; manufacturer: string | null; model: string | null; modelYear: number | null; vesselName:string|null;partNumber:string|null };

export function VehicleMultiSelector({ name, label }: { name: string; label: string }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<VehicleOption[]>([]);
  const [selected, setSelected] = useState<VehicleOption[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setBusy(true);
      setError("");
      try {
        const response = await fetch(`/api/transport-select/vehicles?q=${encodeURIComponent(query)}&page=1&pageSize=50`);
        const result = await response.json();
        if (!response.ok) throw new Error();
        if (active) setResults((result.data.items as VehicleOption[]).filter(item => !selected.some(chosen => chosen.id === item.id)));
      } catch {
        if (active) setError("دریافت فهرست خودروها انجام نشد.");
      } finally {
        if (active) setBusy(false);
      }
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, selected]);

  return <div className="grid gap-2 text-sm font-medium text-slate-700">
    <label className="grid gap-2" htmlFor={`${name}-search`}>{label}
      <input id={`${name}-search`} type="search" role="combobox" aria-expanded="true" aria-controls={`${name}-results`} aria-autocomplete="list" value={query} onChange={event => setQuery(event.target.value)} placeholder="جست‌وجو بر اساس شماره شاسی، سازنده یا مدل" autoComplete="off" className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus-visible:border-indigo-500 focus-visible:ring-4 focus-visible:ring-indigo-100" />
    </label>
    {selected.length > 0 && <ul aria-label="خودروهای انتخاب‌شده" className="grid gap-2">{selected.map(item => <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-indigo-50 px-3 py-2">
      <span><bdi dir="ltr">{item.vin}</bdi> · {item.manufacturer ?? ""} {item.model ?? ""} · {formatManufacturingYear(item.modelYear)} · نام کشتی: {item.vesselName ?? "تعیین نشده"} · پارت: {item.partNumber ? `پارت ${BigInt(item.partNumber).toLocaleString("fa-IR")}` : "تعیین نشده"}</span>
      <button type="button" aria-label={`حذف خودروی ${item.vin}`} className="shrink-0 font-semibold text-indigo-800 underline focus-visible:outline-2 focus-visible:outline-offset-2" onClick={() => setSelected(items => items.filter(value => value.id !== item.id))}>حذف</button>
      <input type="hidden" name={name} value={item.id} />
    </li>)}</ul>}
    {busy && <p role="status">در حال جست‌وجو…</p>}
    {error && <p role="alert">{error}</p>}
    {!busy && !error && <ul id={`${name}-results`} role="listbox" aria-label="نتایج خودروها" className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white">{results.map(item => <li key={item.id}>
      <button type="button" role="option" aria-selected="false" className="w-full px-3 py-2 text-start hover:bg-indigo-50 focus-visible:bg-indigo-50 focus-visible:outline-none" onClick={() => { setSelected(items => items.some(value => value.id === item.id) ? items : [...items, item]); setQuery(""); }}><bdi dir="ltr">{item.vin}</bdi> · {item.manufacturer ?? ""} {item.model ?? ""} · {formatManufacturingYear(item.modelYear)} · نام کشتی: {item.vesselName ?? "تعیین نشده"} · پارت: {item.partNumber ? `پارت ${BigInt(item.partNumber).toLocaleString("fa-IR")}` : "تعیین نشده"}</button>
    </li>)}</ul>}
  </div>;
}
