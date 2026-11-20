import { redirect } from "next/navigation";
import { getCurrentEmployee } from "@/lib/auth";
import { LoginForm } from "@/components/auth/login-form";
export default async function LoginPage() { if (await getCurrentEmployee()) redirect("/"); return <main className="login-page" dir="rtl"><section className="login-card"><span className="brand-mark">ر</span><h1>ورود به راهبر</h1><p>برای ادامه، اطلاعات حساب کاربری خود را وارد کنید.</p><LoginForm/></section></main>; }
