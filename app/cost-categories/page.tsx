import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CostCategoryManager } from "@/components/costs/category-manager";
export const dynamic="force-dynamic";
export default async function CostCategoriesPage(){await requireAdmin();const items=await prisma.costCategory.findMany({orderBy:[{sortOrder:"asc"},{name:"asc"}]});return <main className="vehicle-page" dir="rtl"><div className="page-heading"><div><p className="eyebrow">تنظیمات مالی</p><h1>دسته‌بندی هزینه</h1><p className="subtitle">دسته‌های فعال برای ثبت هزینه جدید در دسترس‌اند؛ دسته‌های غیرفعال در سوابق قبلی باقی می‌مانند.</p></div></div><CostCategoryManager initial={items.map(x=>({id:x.id,name:x.name,isActive:x.isActive,sortOrder:x.sortOrder}))}/></main>;}
