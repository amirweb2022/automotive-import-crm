import { requireAdmin } from "@/lib/auth"; import { prisma } from "@/lib/prisma"; import { CostCategoryManager } from "@/components/costs/category-manager";
export const dynamic="force-dynamic";
export default async function CostCategoriesPage(){await requireAdmin();const items=await prisma.costCategory.findMany({orderBy:[{sortOrder:"asc"},{name:"asc"}]});return <main className="vehicle-page" dir="rtl"><h1>مدیریت دسته‌بندی هزینه</h1><CostCategoryManager initial={items.map(x=>({id:x.id,name:x.name,isActive:x.isActive,sortOrder:x.sortOrder}))}/></main>;}
