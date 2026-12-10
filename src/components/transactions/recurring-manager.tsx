"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pause, Pencil, Play, Plus, Trash2 } from "lucide-react";
import type { ActionResult } from "@/lib/actions";
import type { RecurringExpenseRow } from "@/lib/queries";
import {
  deleteRecurringExpense,
  pauseRecurringExpense,
  resumeRecurringExpense,
} from "@/app/actions/recurring";
import {
  RecurringDialog,
  toastNoAnswer,
} from "@/components/transactions/recurring-dialog";
import { dueCount, isLate, nextFutureDate } from "@/lib/recurring";
import { formatCents, formatLongISODate } from "@/lib/format";
import { t } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function RecurringManager({
  rules,
  members,
  categories,
  currentUserId,
  today,
  postingOff,
}: {
  rules: RecurringExpenseRow[];
  members: { id: string; name: string }[];
  categories: { id: string; label: string }[];
  currentUserId: string;
  /** Today in Paris, from the server: the browser's clock isn't trusted. */
  today: string;
  /** Automatic posting is switched off on this server. */
  postingOff: boolean;
}) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringExpenseRow | null>(null);
  const [deleting, setDeleting] = useState<RecurringExpenseRow | null>(null);
  const [busy, setBusy] = useState(false);

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }
  function openEdit(rule: RecurringExpenseRow) {
    // The server refuses this too; don't let someone fill the form first.
    if (dueCount(rule, today) > 0) {
      toast.error(t.recurring.pending);
      return;
    }
    setEditing(rule);
    setDialogOpen(true);
  }

  async function run(action: Promise<ActionResult>, success: string) {
    setBusy(true);
    try {
      const result = await action;
      if (result.ok) toast.success(success);
      else toast.error(result.error);
      // Also on failure: the usual cause is that this page is out of date.
      router.refresh();
    } catch {
      toastNoAnswer(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    await run(
      deleteRecurringExpense(deleting.id, deleting.revision),
      t.recurring.deleted,
    );
    setDeleting(null);
  }

  return (
    <div className="space-y-4">
      {postingOff && (
        <p
          role="status"
          className="rounded-xl border border-negative/40 bg-negative/10 px-4 py-3 text-sm font-medium text-negative"
        >
          {t.recurring.postingOff}
        </p>
      )}

      <div className="flex justify-end">
        <Button size="sm" onClick={openCreate}>
          <Plus className="size-4" />
          {t.recurring.add}
        </Button>
      </div>

      {rules.length === 0 ? (
        <p className="rounded-xl border border-border bg-card py-10 text-center text-muted-foreground">
          {t.recurring.empty}
        </p>
      ) : (
        <ul className="space-y-3">
          {rules.map((rule) => {
            const resume = () =>
              run(
                resumeRecurringExpense(
                  rule.id,
                  rule.revision,
                  nextFutureDate(rule, today),
                ),
                t.recurring.resumed,
              );
            const category = rule.categoryLabel ?? rule.categoryId;
            return (
              <li
                key={rule.id}
                className="rounded-xl border border-border bg-card p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="font-medium break-words">
                      {rule.description || category}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t.recurring.frequencies[rule.intervalMonths]},{" "}
                      {t.recurring.paidBy(rule.memberName ?? "")}
                    </p>
                    <Badge variant="secondary" className="font-normal">
                      {category}
                    </Badge>
                  </div>
                  <p className="shrink-0 font-semibold text-negative tabular-nums">
                    −{formatCents(rule.amountCents)}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                  <RuleStatus
                    rule={rule}
                    today={today}
                    busy={busy}
                    onRestart={resume}
                  />
                  <div className="ml-auto flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t.common.edit}
                      title={t.common.edit}
                      disabled={busy}
                      onClick={() => openEdit(rule)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    {rule.active ? (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t.recurring.pause}
                        title={t.recurring.pause}
                        disabled={busy}
                        onClick={() =>
                          run(
                            pauseRecurringExpense(rule.id, rule.revision),
                            t.recurring.pausedDone,
                          )
                        }
                      >
                        <Pause className="size-4" />
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t.recurring.resume}
                        title={t.recurring.resume}
                        disabled={busy}
                        onClick={resume}
                      >
                        <Play className="size-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t.common.delete}
                      title={t.common.delete}
                      disabled={busy}
                      onClick={() => setDeleting(rule)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <RecurringDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        members={members}
        categories={categories}
        currentUserId={currentUserId}
        today={today}
        editing={editing}
        onChanged={() => router.refresh()}
      />

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-heading">
              {t.recurring.deleteTitle}
            </DialogTitle>
            <DialogDescription>{t.recurring.deleteHint}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleting(null)}>
              {t.common.cancel}
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={confirmDelete}
            >
              {t.common.delete}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RuleStatus({
  rule,
  today,
  busy,
  onRestart,
}: {
  rule: RecurringExpenseRow;
  today: string;
  busy: boolean;
  onRestart: () => void;
}) {
  const restartDate = formatLongISODate(nextFutureDate(rule, today));

  if (!rule.active) {
    return (
      <div className="min-w-0 space-y-1 text-sm">
        <Badge variant="outline">{t.recurring.paused}</Badge>
        <p className="text-muted-foreground">
          {t.recurring.pausedHint(restartDate)}
        </p>
      </div>
    );
  }

  if (isLate(rule, today)) {
    const count = dueCount(rule, today);
    return (
      <div className="min-w-0 space-y-2 text-sm">
        <Badge variant="destructive">{t.recurring.late(count)}</Badge>
        <p className="text-muted-foreground">
          {count === 1 ? t.recurring.lateOne : t.recurring.lateMany}
        </p>
        <Button variant="outline" size="sm" disabled={busy} onClick={onRestart}>
          {t.recurring.restart(restartDate)}
        </Button>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-1 text-sm">
      {rule.nextOn === today && (
        <Badge variant="outline">{t.recurring.dueToday}</Badge>
      )}
      <p className="text-muted-foreground">
        {t.recurring.next(formatLongISODate(rule.nextOn))}
      </p>
    </div>
  );
}
