import { PageHeader } from "@/components/page-header";
import { TransactionsTable } from "@/components/transactions/transactions-table";
import { requireUser } from "@/lib/session";
import { getMembers } from "@/lib/members";
import { getTransactions, getAttachments } from "@/lib/queries";
import { t } from "@/lib/i18n";

export default async function TransactionsPage() {
  const user = await requireUser();
  const [members, transactions, attachments] = await Promise.all([
    getMembers(),
    getTransactions(),
    getAttachments(),
  ]);

  return (
    <div>
      <PageHeader
        title={t.transactions.title}
        description="Saisissez les dépenses et les revenus du chalet."
      />
      <TransactionsTable
        transactions={transactions}
        members={members}
        currentUserId={user.id}
        isAdmin={user.role === "admin"}
        attachments={attachments}
      />
    </div>
  );
}
