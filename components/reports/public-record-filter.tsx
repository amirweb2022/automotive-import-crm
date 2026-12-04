"use client";

import { useEffect, useId, useState } from "react";

type PublicOption = { id: string; identifier: string; label: string; detail: string };

export function PublicRecordFilter({ label, endpoint, value, onChange }: {
  label: string;
  endpoint: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<PublicOption[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const listboxId = useId();
  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`${endpoint}?q=${encodeURIComponent(query)}&page=1&pageSize=10`);
        const body = await response.json();
        const records = body.data?.items ?? body.data ?? [];
        if (active) setItems(records.map((record: Record<string, unknown>) => {
          const vehicle = record.vehicle as Record<string, unknown> | undefined;
          return ({
          id: String(record.id), identifier: String(record.identifier),
          label: String(record.displayName ?? record.identifier),
          detail: endpoint.includes("cases")
            ? `${String(vehicle?.identifier ?? "")} · ${String(vehicle?.vin ?? "")}`
            : String(record.phone ?? ""),
          });
        }));
      } catch { if (active) setItems([]); }
      finally { if (active) setLoading(false); }
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [endpoint, open, query]);

  const selected = items.find(item => item.identifier === value);
  return <div className="relative grid min-w-0 gap-1.5 text-xs font-semibold text-slate-700">
    <label htmlFor={`${endpoint}-filter`}>{label}</label>
    <input id={`${endpoint}-filter`} type="search" dir="auto" value={open ? query : selected ? `${selected.identifier} · ${selected.label}` : value}
      onFocus={() => { setQuery(""); setOpen(true); }} onChange={event => { setQuery(event.target.value); setOpen(true); }}
      onKeyDown={event => { if (event.key === "Escape") setOpen(false); }} aria-expanded={open} aria-controls={listboxId} aria-autocomplete="list" aria-haspopup="listbox" role="combobox"
      className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800 outline-none focus-visible:border-indigo-500 focus-visible:ring-4 focus-visible:ring-indigo-100"
      placeholder="جست‌وجو با نام یا شناسه" autoComplete="off" />
    {open && <div id={listboxId} role="listbox" aria-label={`${label} — نتایج`} className="absolute inset-x-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
      {loading ? <p role="status" className="p-3 text-sm">در حال جست‌وجو…</p> : items.length ? items.map(item => <button type="button" role="option" key={item.id}
        aria-selected={item.identifier === value} className="flex w-full flex-col items-start rounded-lg px-3 py-2 text-start text-sm hover:bg-indigo-50 focus-visible:bg-indigo-50 focus-visible:outline-none"
        onClick={() => { onChange(item.identifier); setOpen(false); setQuery(""); }}><strong><bdi>{item.identifier}</bdi> · {item.label}</strong><span className="text-xs font-normal text-slate-500">{item.detail}</span></button>) : <p className="p-3 text-sm font-normal text-slate-500">موردی پیدا نشد.</p>}
      <button type="button" className="w-full px-3 py-2 text-start text-xs text-indigo-700 underline" onClick={() => { onChange(""); setOpen(false); setQuery(""); }}>پاک کردن انتخاب</button>
    </div>}
    <input type="hidden" value={value} readOnly />
  </div>;
}
