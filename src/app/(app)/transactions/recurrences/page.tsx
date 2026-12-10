import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { RecurringManager } from "@/components/transactions/recurring-manager";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/session";
import { getMembers } from "@/lib/members";
import { getActiveCategories } from "@/lib/categories";
import { getRecurringExpenses } from "@/lib/queries";
import { parisToday } from "@/lib/recurring";
import { postingIsOff } from "@/lib/recurring-timer";
import { t } from "@/lib/i18n";

export default async function RecurringExpensesPage() {
  const user = await requireUser();
  const [rules, members, categories] = await Promise.all([
    getRecurringExpenses(),
    getMembers(),
    getActiveCategories(),
  ]);

  return (
    <div>
      <PageHeader
        title={t.recurring.title}
        description={t.recurring.subtitle}
        action={
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/transactions" />}
          >
            <ArrowLeft className="size-4" />
            {t.recurring.back}
          </Button>
        }
      />
      <RecurringManager
        rules={rules}
        members={members.map((m) => ({ id: m.id, name: m.name }))}
        categories={categories.map((c) => ({ id: c.id, label: c.label }))}
        currentUserId={user.id}
        today={parisToday()}
        postingOff={postingIsOff()}
      />
    </div>
  );
}
