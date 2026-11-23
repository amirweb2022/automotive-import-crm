import { redirect } from "next/navigation";
import { getCurrentEmployee } from "@/lib/auth";
import { LoginForm } from "@/components/auth/login-form";
export default async function LoginPage() { if (await getCurrentEmployee()) redirect("/"); return <main className="grid min-h-[calc(100vh-3rem)] place-items-center px-4 py-10" dir="rtl"><section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9"><span className="grid size-12 place-items-center rounded-xl bg-indigo-600 text-xl font-bold text-white">ر</span><h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-950">ورود به راهبر</h1><p className="mb-7 mt-2 text-sm leading-7 text-slate-600">برای ادامه، اطلاعات حساب کاربری خود را وارد کنید.</p><LoginForm/></section></main>; }
