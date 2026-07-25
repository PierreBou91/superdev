import { PageHeader } from "@/components/page-header";
import { SettlementsManager } from "@/components/settlements/settlements-manager";
import { requireUser } from "@/lib/session";
import { getMembers } from "@/lib/members";
import { getSettlements } from "@/lib/queries";
import { t } from "@/lib/i18n";
import { isAdmin } from "@/lib/authz";

export default async function SettlementsPage() {
  const user = await requireUser();
  const [members, settlements] = await Promise.all([
    getMembers(),
    getSettlements(),
  ]);

  return (
    <div>
      <PageHeader
        title={t.settlements.title}
        description="Notez les remboursements entre membres pour équilibrer les comptes."
      />
      <SettlementsManager
        settlements={settlements}
        members={members}
        currentUserId={user.id}
        isAdmin={isAdmin(user.role)}
      />
    </div>
  );
}
