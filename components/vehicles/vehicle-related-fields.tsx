"use client";

import { useEffect, useState } from "react";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";

type CustomerOption = { id: string; displayName: string; phone: string; type: "INDIVIDUAL" | "COMPANY" };
type CustomerDraft = { type: "INDIVIDUAL" | "COMPANY"; displayName: string; phone: string; alternatePhone?: string; nationalId?: string; registrationNumber?: string; contactPerson?: string; notes?: string };
export type VehicleRelatedValues = { customerId?: string | null; newCustomer?: CustomerDraft; createShipmentCase: boolean; estimatedArrivalAt?: string | null; clearanceResponsibility?: "CUSTOMER" | "COMPANY" | null; caseNotes?: string };

const control = "min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus-visible:border-indigo-500 focus-visible:ring-4 focus-visible:ring-indigo-100";

export function VehicleRelatedFields({ onChange }: { onChange: (values: VehicleRelatedValues) => void }) {
  const [customerMode, setCustomerMode] = useState<"none" | "existing" | "new">("none");
  const [query, setQuery] = useState("");
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [newCustomer, setNewCustomer] = useState<CustomerDraft>({ type: "INDIVIDUAL", displayName: "", phone: "" });
  const [createShipmentCase, setCreateShipmentCase] = useState(false);
  const [estimatedArrivalAt, setEstimatedArrivalAt] = useState<string | null>(null);
  const [clearanceResponsibility, setClearanceResponsibility] = useState<"CUSTOMER" | "COMPANY" | "">("");
  const [caseNotes, setCaseNotes] = useState("");
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      if (customerMode !== "existing") return;
      try {
        const response = await fetch(`/api/customers?q=${encodeURIComponent(query)}&pageSize=20`);
        const result = await response.json();
        if (!response.ok) throw new Error();
        setCustomers(result.data.items);
        setSearchError("");
      } catch { setSearchError("دریافت فهرست مشتریان انجام نشد."); }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [customerMode, query]);

  useEffect(() => {
    onChange({
      ...(customerMode === "existing" && customerId ? { customerId } : {}),
      ...(customerMode === "new" ? { newCustomer } : {}),
      createShipmentCase,
      ...(createShipmentCase ? { estimatedArrivalAt, clearanceResponsibility: clearanceResponsibility || null, caseNotes } : {}),
    });
  }, [customerMode, customerId, newCustomer, createShipmentCase, estimatedArrivalAt, clearanceResponsibility, caseNotes, onChange]);

  return <section className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4" aria-label="اطلاعات مرتبط با خودرو">
    <div className="grid gap-2">
      <h3 className="font-semibold text-slate-900">مشتری خدمات خودرو</h3>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={control} aria-pressed={customerMode === "none"} onClick={() => { setCustomerMode("none"); setCustomerId(""); }}>بدون مشتری</button>
        <button type="button" className={control} aria-pressed={customerMode === "existing"} onClick={() => setCustomerMode("existing")}>انتخاب مشتری موجود</button>
        <button type="button" className={control} aria-pressed={customerMode === "new"} onClick={() => setCustomerMode("new")}>ثبت مشتری جدید</button>
      </div>
      {customerMode === "existing" && <div className="grid gap-2">
        <label className="grid gap-1 text-sm" htmlFor="vehicle-customer-search">جست‌وجوی نام یا شماره تماس</label>
        <input id="vehicle-customer-search" className={control} value={query} onChange={event => setQuery(event.target.value)} autoComplete="off" />
        {searchError && <p role="alert" className="text-sm text-rose-700">{searchError}</p>}
        <label className="grid gap-1 text-sm">مشتری
          <select className={control} value={customerId} onChange={event => setCustomerId(event.target.value)}>
            <option value="">انتخاب کنید</option>
            {customers.map(customer => <option key={customer.id} value={customer.id}>{customer.displayName} · {customer.phone}</option>)}
          </select>
        </label>
      </div>}
      {customerMode === "new" && <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">نوع مشتری<select className={control} value={newCustomer.type} onChange={event => setNewCustomer(value => ({ ...value, type: event.target.value as CustomerDraft["type"] }))}><option value="INDIVIDUAL">شخص حقیقی</option><option value="COMPANY">شرکت</option></select></label>
        <label className="grid gap-1 text-sm">نام مشتری<input className={control} required value={newCustomer.displayName} onChange={event => setNewCustomer(value => ({ ...value, displayName: event.target.value }))} /></label>
        <label className="grid gap-1 text-sm">شماره تماس<input className={control} required dir="ltr" inputMode="tel" value={newCustomer.phone} onChange={event => setNewCustomer(value => ({ ...value, phone: event.target.value }))} /></label>
        <label className="grid gap-1 text-sm">شناسه ملی / کد ملی<input className={control} value={newCustomer.nationalId ?? ""} onChange={event => setNewCustomer(value => ({ ...value, nationalId: event.target.value }))} /></label>
        {newCustomer.type === "COMPANY" && <>
          <label className="grid gap-1 text-sm">شماره ثبت<input className={control} value={newCustomer.registrationNumber ?? ""} onChange={event => setNewCustomer(value => ({ ...value, registrationNumber: event.target.value }))} /></label>
          <label className="grid gap-1 text-sm">شخص رابط<input className={control} value={newCustomer.contactPerson ?? ""} onChange={event => setNewCustomer(value => ({ ...value, contactPerson: event.target.value }))} /></label>
        </>}
      </div>}
    </div>
    <div className="grid gap-2 border-t border-slate-200 pt-4">
      <label className="flex items-center gap-2 font-semibold text-slate-900"><input type="checkbox" checked={createShipmentCase} onChange={event => setCreateShipmentCase(event.target.checked)} />هم‌زمان پرونده حمل باز شود</label>
      {createShipmentCase && <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">زمان تخمینی رسیدن<JalaliDatePicker value={estimatedArrivalAt} onChange={setEstimatedArrivalAt} /></label>
        <label className="grid gap-1 text-sm">مسئول ترخیص<select className={control} value={clearanceResponsibility} onChange={event => setClearanceResponsibility(event.target.value as "CUSTOMER" | "COMPANY" | "")}><option value="">تعیین‌نشده</option><option value="CUSTOMER">مشتری</option><option value="COMPANY">شرکت</option></select></label>
        <label className="grid gap-1 text-sm sm:col-span-2">یادداشت پرونده<textarea className={control} rows={2} value={caseNotes} onChange={event => setCaseNotes(event.target.value)} /></label>
      </div>}
    </div>
  </section>;
}
