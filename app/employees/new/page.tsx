import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { EmployeeCreateForm } from "@/components/employees/employee-forms";
export default async function NewEmployeePage() { await requireAdmin(); return <section className="employee-page" dir="rtl"><div className="page-heading"><div><Link href="/employees">کارمندان</Link><h1>افزودن کارمند</h1></div></div><EmployeeCreateForm/></section> }
