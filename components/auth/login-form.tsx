"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginForm() {
  const router = useRouter(); const [show, setShow] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); const data = new FormData(event.currentTarget);
    try { const response = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: data.get("username"), password: data.get("password") }) }); if (!response.ok) { setError("نام کاربری یا گذرواژه نادرست است."); return; } router.replace("/"); router.refresh(); }
    catch { setError("ورود انجام نشد. دوباره تلاش کنید."); } finally { setBusy(false); }
  }
  return <form className="grid gap-4" onSubmit={submit} dir="rtl"><label className="grid gap-2 text-sm font-semibold text-slate-700" htmlFor="username">نام کاربری<Input id="username" name="username" autoComplete="username" required maxLength={80}/></label><div className="grid gap-2"><label className="text-sm font-semibold text-slate-700" htmlFor="password">گذرواژه</label><div className="relative"><Input className="pl-12" id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required/><button className="absolute left-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-slate-500 hover:bg-slate-100" type="button" aria-label={show ? "پنهان کردن گذرواژه" : "نمایش گذرواژه"} onClick={() => setShow(!show)}>{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></div>{error && <p role="alert" className="text-sm text-rose-700">{error}</p>}<Button disabled={busy} className="mt-2">{busy ? "در حال ورود…" : "ورود"}</Button></form>;
}
