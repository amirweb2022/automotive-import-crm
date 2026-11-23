"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function EmployeeCreateForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/employees", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fullName: form.get("fullName"), username: form.get("username"), password: form.get("password"), role: form.get("role"), isActive: form.get("isActive") === "on" }) });
      const json = await response.json();
      if (!response.ok) { setError(json.error?.message ?? json.error ?? "ایجاد حساب انجام نشد."); return; }
      router.push(`/employees/${json.data.id}`);
    } catch { setError("ارتباط با سرور برقرار نشد. اطلاعات را بررسی و دوباره تلاش کنید."); }
    finally { setBusy(false); }
  }
  const field = "grid content-start gap-2 text-sm font-medium text-slate-700";
  const control = "mt-1 min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600";
  return <form className="grid max-w-2xl gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" dir="rtl" onSubmit={submit}>
    <label className={field}>نام کامل<input className={control} name="fullName" required minLength={2} autoComplete="name"/></label>
    <label className={field}>نام کاربری<input className={control} name="username" required minLength={3} autoComplete="off"/></label>
    <label className={field}>گذرواژه (حداقل ۱۲ نویسه)<input className={control} name="password" type="password" required minLength={12} autoComplete="new-password"/></label>
    <label className={field}>نقش<select className={control} name="role"><option value="EMPLOYEE">کارمند</option><option value="ADMIN">مدیر</option></select></label>
    <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-slate-700"><input className="size-4 accent-indigo-600" name="isActive" type="checkbox" defaultChecked/> حساب فعال باشد</label>
    {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{error}</p>}<button className="inline-flex min-h-10 w-fit items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50" disabled={busy}>{busy ? "در حال ایجاد…" : "ایجاد کارمند"}</button>
  </form>;
}

export function EmployeeDetailActions({ employee, currentId }: { employee: { id: string; fullName: string; role: string; isActive: boolean }; currentId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function request(url: string, method: string, body: Record<string, FormDataEntryValue | boolean>) {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const json = await response.json();
      if (!response.ok) { setError(json.error?.message ?? json.error ?? "عملیات انجام نشد."); return false; }
      setMessage("تغییرات با موفقیت ثبت شد."); router.refresh(); return true;
    } catch { setError("ارتباط با سرور برقرار نشد. دوباره تلاش کنید."); return false; }
    finally { setBusy(false); }
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    await request(`/api/employees/${employee.id}`, "PATCH", { fullName: form.get("fullName")!, role: form.get("role")!, isActive: form.get("isActive") === "on" });
  }
  async function reset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget;
    const saved = await request(`/api/employees/${employee.id}`, "POST", { password: new FormData(form).get("password")! });
    if (saved) form.reset();
  }
  return <>
    <div className="mb-4 flex flex-wrap gap-2"><span className={`inline-flex rounded-full border px-3 py-1 text-sm font-medium ${employee.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-slate-100 text-slate-700"}`}>{employee.isActive ? "حساب فعال" : "حساب غیرفعال"}</span><span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-800">{employee.role === "ADMIN" ? "مدیر" : "کارمند"}</span></div>
    <form className="grid max-w-2xl gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" dir="rtl" onSubmit={save}>
      <label className="grid gap-2 text-sm font-medium text-slate-700">نام کامل<input className="mt-1 min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600" name="fullName" defaultValue={employee.fullName} required minLength={2} autoComplete="name"/></label>
      <label className="grid gap-2 text-sm font-medium text-slate-700">نقش<select className="mt-1 min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600" name="role" defaultValue={employee.role}><option value="EMPLOYEE">کارمند</option><option value="ADMIN">مدیر</option></select></label>
      <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-slate-700"><input className="size-4 accent-indigo-600" name="isActive" type="checkbox" defaultChecked={employee.isActive} disabled={employee.id === currentId && employee.isActive}/> حساب فعال باشد</label>
      <button className="inline-flex min-h-10 w-fit items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره تغییرات"}</button>
    </form>
    <form className="mt-6 grid max-w-2xl gap-4 border-t border-slate-200 pt-5" dir="rtl" onSubmit={reset}><h2 className="font-semibold text-slate-900">بازنشانی گذرواژه</h2><label className="grid gap-2 text-sm font-medium text-slate-700">گذرواژه جدید<input className="mt-1 min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600" name="password" type="password" required minLength={12} autoComplete="new-password"/></label><button className="inline-flex min-h-10 w-fit items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50" disabled={busy}>{busy ? "در حال ثبت…" : "بازنشانی"}</button></form>
    {error && <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{error}</p>}{message && <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{message}</p>}
  </>;
}
