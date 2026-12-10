import Link from "next/link";
import { Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { TransactionsTable } from "@/components/transactions/transactions-table";
import { ExportMenu } from "@/components/transactions/export-menu";
import { requireUser } from "@/lib/session";
import { getMembers } from "@/lib/members";
import { getActiveCategories } from "@/lib/categories";
import { getTransactions, getAttachments } from "@/lib/queries";
import { t } from "@/lib/i18n";
import { isAdmin } from "@/lib/authz";

export default async function TransactionsPage() {
  const user = await requireUser();
  const [members, categories, transactions, attachments] = await Promise.all([
    getMembers(),
    getActiveCategories(),
    getTransactions(),
    getAttachments(),
  ]);

  return (
    <div>
      <PageHeader
        title={t.transactions.title}
        description="Saisissez les dépenses et les revenus du 556."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href="/transactions/recurrences" />}
            >
              <Repeat className="size-4" />
              {t.recurring.title}
            </Button>
            <ExportMenu />
          </div>
        }
      />
      <TransactionsTable
        transactions={transactions}
        members={members}
        categories={categories.map((c) => ({ id: c.id, label: c.label }))}
        currentUserId={user.id}
        isAdmin={isAdmin(user.role)}
        attachments={attachments}
      />
    </div>
  );
}
