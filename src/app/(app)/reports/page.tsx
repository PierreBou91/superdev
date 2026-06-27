import { PageHeader } from "@/components/page-header";
import { ReportsView } from "@/components/reports/reports-view";
import { requireUser } from "@/lib/session";
import { getTransactions } from "@/lib/queries";
import { t } from "@/lib/i18n";

export default async function ReportsPage() {
  await requireUser();
  const transactions = await getTransactions();
  const data = transactions.map((tx) => ({
    kind: tx.kind,
    amountCents: tx.amountCents,
    categoryId: tx.categoryId,
    categoryLabel: tx.categoryLabel,
    occurredAt: tx.occurredAt,
  }));

  return (
    <div>
      <PageHeader
        title={t.reports.title}
        description="L’appartement est-il rentable ? Comparez revenus et dépenses."
      />
      <ReportsView transactions={data} />
    </div>
  );
}
