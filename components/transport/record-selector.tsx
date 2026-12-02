"use client";

import { useEffect, useState } from "react";
import { formatManufacturingYear } from "@/lib/vehicles/presentation";

type Option = { id: string; title: string; detail: string };

export function RecordSelector({ name, label, endpoint, hint }: { name: string; label: string; endpoint: string; hint: string }) {
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<Option[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [selected, setSelected] = useState<Option | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setBusy(true); setError("");
      try {
        const response = await fetch(`${endpoint}?q=${encodeURIComponent(query)}&page=${page}`);
        const result = await response.json();
        if (!response.ok) throw new Error();
        const items = result.data.items as Record<string, unknown>[];
        const next = items.map(item => endpoint.includes("vehicles")
          ? { id: String(item.id), title: String(item.identifier), detail: `${String(item.vin)} · ${String(item.manufacturer ?? "")} ${String(item.model ?? "")} · ${formatManufacturingYear(typeof item.modelYear === "number" ? item.modelYear : null)}` }
          : { id: String(item.id), title: String(item.identifier), detail: `${String(item.registrationPlate)} · ${String(item.driverName)}` });
        if (active) { setOptions(current => page === 1 ? next : [...current, ...next]); setTotalPages(result.data.totalPages); }
      } catch { if (active) setError("دریافت فهرست انجام نشد."); }
      finally { if (active) setBusy(false); }
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [endpoint, page, query]);
  return <div className="grid gap-2">
    <label className="grid gap-2 text-sm font-medium text-slate-700" htmlFor={`${name}-search`}>{label}
      <input id={`${name}-search`} type="search" value={selected ? selected.title : query} onChange={event => { setSelected(null); setQuery(event.target.value); setPage(1); setOptions([]); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={event => { if (event.key === "Escape") setOpen(false); }} aria-expanded={open} aria-controls={`${name}-options`} aria-autocomplete="list" role="combobox" autoComplete="off" className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus-visible:border-indigo-500 focus-visible:ring-4 focus-visible:ring-indigo-100" placeholder={hint}/>
    </label>
    {selected && <div className="flex items-center justify-between gap-3 rounded-lg bg-indigo-50 px-3 py-2 text-sm"><span><strong dir="ltr">{selected.title}</strong><span className="ms-2 text-slate-600">{selected.detail}</span></span><button type="button" className="font-semibold text-indigo-800 underline" onClick={() => { setSelected(null); setQuery(""); setPage(1); setOptions([]); setOpen(true); }}>تغییر</button></div>}
    <input type="hidden" name={name} value={selected?.id ?? ""}/>
    {open && !selected && <div id={`${name}-options`} role="listbox" className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
      {busy && page === 1 ? <p className="p-3 text-sm text-slate-500" role="status">در حال جست‌وجو…</p> : error ? <p className="p-3 text-sm text-rose-700" role="alert">{error}</p> : options.length ? <>{options.map(option => <button key={option.id} type="button" role="option" aria-selected="false" className="flex w-full flex-col items-start gap-1 rounded-lg px-3 py-2 text-start hover:bg-indigo-50 focus-visible:bg-indigo-50 focus-visible:outline-none" onClick={() => { setSelected(option); setQuery(""); setOpen(false); }}><strong dir="ltr">{option.title}</strong><span className="text-xs text-slate-500">{option.detail}</span></button>)}{page < totalPages && <button type="button" className="min-h-10 w-full rounded-lg px-3 text-sm font-semibold text-indigo-700 hover:bg-indigo-50" onClick={() => setPage(current => current + 1)} disabled={busy}>{busy ? "در حال بارگذاری…" : "نمایش موارد بیشتر"}</button>}</> : <p className="p-3 text-sm text-slate-500">موردی پیدا نشد.</p>}
    </div>}
  </div>;
}
