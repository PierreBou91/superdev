"use client";

import { useMemo, useState } from "react";
import { TrendingDown, TrendingUp, Scale } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCents, formatCentsSigned } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type ReportTxn = {
  kind: "expense" | "income";
  amountCents: number;
  categoryId: string;
  categoryLabel: string | null;
  occurredAt: string;
};

export function ReportsView({ transactions }: { transactions: ReportTxn[] }) {
  const years = useMemo(() => {
    const set = new Set(transactions.map((tx) => tx.occurredAt.slice(0, 4)));
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const [year, setYear] = useState<string>("all");

  const filtered = useMemo(
    () =>
      year === "all"
        ? transactions
        : transactions.filter((tx) => tx.occurredAt.startsWith(year)),
    [transactions, year],
  );

  const totals = useMemo(() => {
    let income = 0;
    let expenses = 0;
    for (const tx of filtered) {
      if (tx.kind === "income") income += tx.amountCents;
      else expenses += tx.amountCents;
    }
    return { income, expenses, net: income - expenses };
  }, [filtered]);

  const byCategory = useMemo(() => {
    const map = new Map<
      string,
      { label: string; expense: number; income: number }
    >();
    for (const tx of filtered) {
      const entry = map.get(tx.categoryId) ?? {
        label: tx.categoryLabel ?? tx.categoryId,
        expense: 0,
        income: 0,
      };
      if (tx.kind === "income") entry.income += tx.amountCents;
      else entry.expense += tx.amountCents;
      map.set(tx.categoryId, entry);
    }
    const rows = [...map.entries()].map(([categoryId, v]) => ({
      categoryId,
      ...v,
      total: v.expense + v.income,
    }));
    rows.sort((a, b) => b.total - a.total);
    return rows;
  }, [filtered]);

  const maxBar = Math.max(1, ...byCategory.map((r) => Math.max(r.expense, r.income)));
  const isProfit = totals.net >= 0;

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">{t.reports.period} :</span>
        <Select value={year} onValueChange={(v) => v && setYear(v)}>
          <SelectTrigger size="sm" className="w-44">
            <SelectValue>
              {(v) => (v === "all" ? t.reports.allTime : (v as string))}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t.reports.allTime}</SelectItem>
            {years.map((y) => (
              <SelectItem key={y} value={y}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between gap-4 p-5">
            <div>
              <p className="text-sm text-muted-foreground">{t.reports.income}</p>
              <p className="mt-1 font-heading text-2xl font-semibold tabular-nums">
                {formatCents(totals.income)}
              </p>
            </div>
            <div className="rounded-full bg-muted/60 p-3">
              <TrendingUp className="size-5 text-positive" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between gap-4 p-5">
            <div>
              <p className="text-sm text-muted-foreground">{t.reports.expenses}</p>
              <p className="mt-1 font-heading text-2xl font-semibold tabular-nums">
                {formatCents(totals.expenses)}
              </p>
            </div>
            <div className="rounded-full bg-muted/60 p-3">
              <TrendingDown className="size-5 text-negative" />
            </div>
          </CardContent>
        </Card>
        <Card
          className={cn(
            "border-2",
            isProfit ? "border-positive/30" : "border-negative/30",
          )}
        >
          <CardContent className="flex items-center justify-between gap-4 p-5">
            <div>
              <p className="text-sm text-muted-foreground">{t.reports.net}</p>
              <p
                className={cn(
                  "mt-1 font-heading text-2xl font-semibold tabular-nums",
                  isProfit ? "text-positive" : "text-negative",
                )}
              >
                {formatCentsSigned(totals.net)}
              </p>
              <p className="text-xs text-muted-foreground">
                {isProfit ? t.reports.profit : t.reports.loss}
              </p>
            </div>
            <div className="rounded-full bg-muted/60 p-3">
              <Scale className="size-5 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-heading">{t.reports.byCategory}</CardTitle>
        </CardHeader>
        <CardContent>
          {byCategory.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">
              {t.transactions.empty}
            </p>
          ) : (
            <ul className="space-y-4">
              {byCategory.map((row) => (
                <li key={row.categoryId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{row.label}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {row.income > 0 && (
                        <span className="text-positive">
                          +{formatCents(row.income)}
                        </span>
                      )}
                      {row.income > 0 && row.expense > 0 && " · "}
                      {row.expense > 0 && (
                        <span className="text-negative">
                          −{formatCents(row.expense)}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <Bar
                      value={row.expense}
                      max={maxBar}
                      className="bg-negative/70"
                    />
                    <Bar
                      value={row.income}
                      max={maxBar}
                      className="bg-positive/70"
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Bar({
  value,
  max,
  className,
}: {
  value: number;
  max: number;
  className?: string;
}) {
  if (value <= 0) return null;
  const pct = Math.max(2, (value / max) * 100);
  return (
    <div
      className={cn("h-2.5 rounded-full", className)}
      style={{ width: `${pct / 2}%` }}
    />
  );
}
