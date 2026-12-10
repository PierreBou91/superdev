"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil, Trash2, Plus, Paperclip, Repeat } from "lucide-react";
import type { Member } from "@/lib/members";
import type { TransactionRow, AttachmentRow } from "@/lib/queries";
import { deleteTransaction } from "@/app/actions/transactions";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { AttachmentPreviewDialog } from "@/components/attachment-preview";
import { formatCents, formatDate } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Filter = "all" | "expense" | "income";

export function TransactionsTable({
  transactions,
  members,
  categories,
  currentUserId,
  isAdmin,
  attachments,
}: {
  transactions: TransactionRow[];
  members: Member[];
  categories: { id: string; label: string }[];
  currentUserId: string;
  isAdmin: boolean;
  attachments: AttachmentRow[];
}) {
  const attachmentsByTx = useMemo(() => {
    const map = new Map<string, AttachmentRow[]>();
    for (const a of attachments) {
      const list = map.get(a.transactionId) ?? [];
      list.push(a);
      map.set(a.transactionId, list);
    }
    return map;
  }, [attachments]);
  const router = useRouter();
  const [kindFilter, setKindFilter] = useState<Filter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [memberFilter, setMemberFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TransactionRow | null>(null);
  const [deleting, setDeleting] = useState<TransactionRow | null>(null);
  const [previewing, setPreviewing] = useState<AttachmentRow[] | null>(null);

  const filtered = useMemo(
    () =>
      transactions.filter(
        (tx) =>
          (kindFilter === "all" || tx.kind === kindFilter) &&
          (categoryFilter === "all" || tx.categoryId === categoryFilter) &&
          (memberFilter === "all" || tx.memberId === memberFilter),
      ),
    [transactions, kindFilter, categoryFilter, memberFilter],
  );

  function canEdit(tx: TransactionRow) {
    return isAdmin || tx.memberId === currentUserId;
  }

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }
  function openEdit(tx: TransactionRow) {
    setEditing(tx);
    setDialogOpen(true);
  }

  async function confirmDelete() {
    if (!deleting) return;
    const result = await deleteTransaction(deleting.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Opération supprimée.");
    setDeleting(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={kindFilter} onValueChange={(v) => v && setKindFilter(v as Filter)}>
          <SelectTrigger size="sm" className="w-36">
            <SelectValue>
              {(v) =>
                v === "expense"
                  ? t.transactions.expense
                  : v === "income"
                    ? t.transactions.income
                    : t.common.all
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t.common.all}</SelectItem>
            <SelectItem value="expense">{t.transactions.expense}</SelectItem>
            <SelectItem value="income">{t.transactions.income}</SelectItem>
          </SelectContent>
        </Select>

        <Select value={categoryFilter} onValueChange={(v) => v && setCategoryFilter(v)}>
          <SelectTrigger size="sm" className="w-48">
            <SelectValue>
              {(v) =>
                v === "all"
                  ? t.common.all
                  : (categories.find((c) => c.id === v)?.label ?? (v as string))
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t.common.all}</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={memberFilter} onValueChange={(v) => v && setMemberFilter(v)}>
          <SelectTrigger size="sm" className="w-40">
            <SelectValue>
              {(v) =>
                v === "all"
                  ? t.common.all
                  : (members.find((m) => m.id === v)?.name ?? "")
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t.common.all}</SelectItem>
            {members.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button size="sm" className="ml-auto" onClick={openCreate}>
          <Plus className="size-4" />
          {t.transactions.add}
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.transactions.date}</TableHead>
              <TableHead>{t.transactions.description}</TableHead>
              <TableHead>{t.transactions.category}</TableHead>
              <TableHead>Membre</TableHead>
              <TableHead className="text-right">{t.transactions.amount}</TableHead>
              <TableHead className="text-right">{t.common.actions}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((tx) => {
              const isIncome = tx.kind === "income";
              const nAttach = attachmentsByTx.get(tx.id)?.length ?? 0;
              return (
                <TableRow key={tx.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {formatDate(tx.occurredAt)}
                  </TableCell>
                  <TableCell className="max-w-[18rem]">
                    <span className="flex items-center gap-2">
                      <span className="truncate">
                        {tx.description || (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </span>
                      {tx.recurringDueOn && (
                        <span
                          role="img"
                          aria-label={t.recurring.autoAdded}
                          title={t.recurring.autoAdded}
                          className="shrink-0 text-muted-foreground"
                        >
                          <Repeat className="size-3.5" />
                        </span>
                      )}
                      {nAttach > 0 && (
                        <button
                          type="button"
                          aria-label={t.transactions.attachments}
                          onClick={() =>
                            setPreviewing(attachmentsByTx.get(tx.id) ?? [])
                          }
                          className="flex shrink-0 items-center gap-0.5 rounded text-muted-foreground transition-colors hover:text-foreground"
                        >
                          <Paperclip className="size-3.5" />
                          {nAttach > 1 && (
                            <span className="text-xs">{nAttach}</span>
                          )}
                        </button>
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="font-normal">
                      {tx.categoryLabel ?? tx.categoryId}
                    </Badge>
                  </TableCell>
                  <TableCell>{tx.memberName}</TableCell>
                  <TableCell
                    className={cn(
                      "text-right font-semibold tabular-nums",
                      isIncome ? "text-positive" : "text-negative",
                    )}
                  >
                    {isIncome ? "+" : "−"}
                    {formatCents(tx.amountCents)}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {canEdit(tx) ? (
                        <>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t.common.edit}
                            onClick={() => openEdit(tx)}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t.common.delete}
                            onClick={() => setDeleting(tx)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-10 text-center text-muted-foreground"
                >
                  {t.transactions.empty}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <AttachmentPreviewDialog
        attachments={previewing}
        onOpenChange={(o) => !o && setPreviewing(null)}
      />

      <TransactionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        members={members}
        categories={categories}
        currentUserId={currentUserId}
        editing={editing}
        attachments={editing ? (attachmentsByTx.get(editing.id) ?? []) : []}
        onSaved={() => router.refresh()}
      />

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-heading">
              {t.common.delete}
            </DialogTitle>
            <DialogDescription>
              Cette opération sera définitivement supprimée.
              {deleting?.recurringExpenseId &&
                ` ${t.recurring.deleteEntryHint}`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleting(null)}>
              {t.common.cancel}
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              {t.common.delete}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
