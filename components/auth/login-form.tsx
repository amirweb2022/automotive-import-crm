"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
export function LoginForm() {
 const router = useRouter(); const [show, setShow] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
 async function submit(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); setBusy(true); setError(""); const data = new FormData(event.currentTarget); try { const response = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: data.get("username"), password: data.get("password") }) }); if (!response.ok) { setError("نام کاربری یا گذرواژه نادرست است."); return; } router.replace("/"); router.refresh(); } catch { setError("ورود انجام نشد. دوباره تلاش کنید."); } finally { setBusy(false); } }
 return <form className="auth-form" onSubmit={submit} dir="rtl"><label htmlFor="username">نام کاربری</label><input id="username" name="username" autoComplete="username" required maxLength={80} /><label htmlFor="password">گذرواژه</label><div className="password-input"><input id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required /><button type="button" aria-label={show ? "پنهان کردن گذرواژه" : "نمایش گذرواژه"} onClick={() => setShow(!show)}>{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div>{error && <p role="alert" className="auth-error">{error}</p>}<button className="primary-button" disabled={busy}>{busy ? "در حال ورود…" : "ورود"}</button></form>;
}
