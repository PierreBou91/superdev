import { ArrowRight, TrendingDown, TrendingUp, Scale } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/session";
import { getMembers } from "@/lib/members";
import { getTransactions, getSettlements } from "@/lib/queries";
import {
  computeBalances,
  simplifyDebts,
  computeProfitability,
} from "@/lib/balances";
import { formatCents, formatCentsSigned } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export default async function DashboardPage() {
  const user = await requireUser();
  const [members, transactions, settlements] = await Promise.all([
    getMembers(),
    getTransactions(),
    getSettlements(),
  ]);

  const txns = transactions.map((tx) => ({
    kind: tx.kind,
    memberId: tx.memberId,
    amountCents: tx.amountCents,
  }));
  const setts = settlements.map((s) => ({
    fromUserId: s.fromUserId,
    toUserId: s.toUserId,
    amountCents: s.amountCents,
  }));

  const balances = computeBalances(members, txns, setts).sort(
    (a, b) => b.balanceCents - a.balanceCents,
  );
  const transfers = simplifyDebts(balances);
  const profit = computeProfitability(txns);
  const nameById = new Map(members.map((m) => [m.id, m.name]));
  const complices = new Set(
    members.filter((m) => !m.sharesCosts).map((m) => m.id),
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title={t.nav.dashboard}
        description={`Bienvenue, ${user.name.split(" ")[0]} 👋`}
      />

      {/* Profitability summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label={t.reports.income}
          value={formatCents(profit.totalIncomeCents)}
          icon={<TrendingUp className="size-5 text-positive" />}
          tone="positive"
        />
        <StatCard
          label={t.reports.expenses}
          value={formatCents(profit.totalExpensesCents)}
          icon={<TrendingDown className="size-5 text-negative" />}
          tone="negative"
        />
        <StatCard
          label={t.reports.net}
          value={formatCentsSigned(profit.netCents)}
          sub={profit.netCents >= 0 ? t.reports.profit : t.reports.loss}
          icon={<Scale className="size-5 text-primary" />}
          tone={profit.netCents >= 0 ? "positive" : "negative"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Balances */}
        <Card>
          <CardHeader>
            <CardTitle className="font-heading">{t.balances.title}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {balances.map((b) => {
                const positive = b.balanceCents >= 0;
                const settled = b.balanceCents === 0;
                return (
                  <li
                    key={b.memberId}
                    className="flex items-center justify-between gap-4 rounded-lg px-2 py-1.5"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      {b.name}
                      {complices.has(b.memberId) && (
                        <Badge variant="outline" className="font-normal">
                          {t.members.complice}
                        </Badge>
                      )}
                    </span>
                    <div className="flex items-center gap-3">
                      {!settled && (
                        <span className="text-xs text-muted-foreground">
                          {positive ? t.balances.ahead : t.balances.owes}
                        </span>
                      )}
                      <span
                        className={cn(
                          "rounded-full px-3 py-1 text-sm font-semibold tabular-nums",
                          settled
                            ? "bg-muted text-muted-foreground"
                            : positive
                              ? "bg-positive/10 text-positive"
                              : "bg-negative/10 text-negative",
                        )}
                      >
                        {formatCentsSigned(b.balanceCents)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
            {complices.size > 0 && (
              <p className="mt-4 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                {t.balances.compliceNote}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Suggested settlements */}
        <Card>
          <CardHeader>
            <CardTitle className="font-heading">
              {t.balances.suggestedSettlements}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {transfers.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground">
                {t.balances.settledUp}
              </p>
            ) : (
              <ul className="space-y-2">
                {transfers.map((tr, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-background/40 px-3 py-2"
                  >
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium text-negative">
                        {nameById.get(tr.fromId)}
                      </span>
                      <ArrowRight className="size-4 text-muted-foreground" />
                      <span className="font-medium text-positive">
                        {nameById.get(tr.toId)}
                      </span>
                    </div>
                    <span className="font-semibold tabular-nums">
                      {formatCents(tr.amountCents)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  icon,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  tone: "positive" | "negative";
}) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-4 p-5">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p
            className={cn(
              "mt-1 font-heading text-2xl font-semibold tabular-nums",
              tone === "positive" ? "text-foreground" : "text-foreground",
            )}
          >
            {value}
          </p>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
        <div className="rounded-full bg-muted/60 p-3">{icon}</div>
      </CardContent>
    </Card>
  );
}
