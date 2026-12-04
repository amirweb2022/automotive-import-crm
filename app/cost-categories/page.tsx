import { requireAdmin } from "@/lib/auth";
import { costCategoryService } from "@/lib/costs/categories";
import { CostCategoryManager } from "@/components/costs/category-manager";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
export const dynamic="force-dynamic";
export default async function CostCategoriesPage(){await requireAdmin();const items=await costCategoryService.list(true);return <PageContainer><PageHeader eyebrow="تنظیمات مالی" title="دسته‌بندی هزینه" description="دسته‌های فعال برای ثبت هزینه جدید در دسترس‌اند؛ دسته‌های غیرفعال در سوابق قبلی باقی می‌مانند."/><CostCategoryManager initial={items.map(x=>({id:x.id,name:x.name,isActive:x.isActive,sortOrder:x.sortOrder}))}/></PageContainer>;}
