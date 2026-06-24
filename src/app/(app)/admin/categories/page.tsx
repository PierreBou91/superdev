import { PageHeader } from "@/components/page-header";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { CategoriesManager } from "@/components/admin/categories-manager";
import { requireAdmin } from "@/lib/session";
import { getCategories } from "@/lib/categories";
import { t } from "@/lib/i18n";

export default async function AdminCategoriesPage() {
  await requireAdmin();
  const categories = await getCategories();
  return (
    <div>
      <PageHeader
        title={t.admin.title}
        description="Gérez les catégories de dépenses et de revenus."
      />
      <AdminTabs />
      <CategoriesManager categories={categories} />
    </div>
  );
}
