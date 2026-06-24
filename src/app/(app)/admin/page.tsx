import { PageHeader } from "@/components/page-header";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { UsersManager } from "@/components/admin/users-manager";
import { requireAdmin } from "@/lib/session";
import { t } from "@/lib/i18n";

export default async function AdminPage() {
  const admin = await requireAdmin();
  return (
    <div>
      <PageHeader
        title={t.admin.title}
        description="Créez et gérez les comptes des membres du chalet."
      />
      <AdminTabs />
      <UsersManager currentUserId={admin.id} />
    </div>
  );
}
