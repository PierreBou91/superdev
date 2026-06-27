"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Paperclip, X, FileText } from "lucide-react";
import type { Member } from "@/lib/members";
import type { TransactionRow, AttachmentRow } from "@/lib/queries";
import {
  createTransaction,
  updateTransaction,
} from "@/app/actions/transactions";
import {
  uploadAttachment,
  deleteAttachment,
} from "@/app/actions/attachments";
import { parseAmountToCents } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function todayISO() {
  return new Date().toLocaleDateString("en-CA"); // yyyy-mm-dd, local
}

type Kind = "expense" | "income";
type CategoryChoice = { id: string; label: string };

/** Optional initial values for create mode (e.g. from a booking). */
export type TransactionPrefill = {
  kind?: Kind;
  amountCents?: number;
  memberId?: string;
  categoryId?: string;
  occurredAt?: string;
  description?: string;
};

export function TransactionDialog({
  open,
  onOpenChange,
  members,
  categories,
  currentUserId,
  editing,
  attachments = [],
  prefill,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  members: Member[];
  categories: CategoryChoice[];
  currentUserId: string;
  editing?: TransactionRow | null;
  attachments?: AttachmentRow[];
  prefill?: TransactionPrefill;
  onSaved: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<Kind>("expense");
  const [amount, setAmount] = useState("");
  const [memberId, setMemberId] = useState(currentUserId);
  const [categoryId, setCategoryId] = useState<string>(
    categories[0]?.id ?? "other",
  );
  const [occurredAt, setOccurredAt] = useState(todayISO());
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Include the edited transaction's (possibly archived) category so the select
  // can still show it, even when it's no longer in the active list.
  const categoryChoices: CategoryChoice[] =
    editing && !categories.some((c) => c.id === editing.categoryId)
      ? [
          { id: editing.categoryId, label: editing.categoryLabel ?? editing.categoryId },
          ...categories,
        ]
      : categories;
  const categoryLabelOf = (id: string) =>
    categoryChoices.find((c) => c.id === id)?.label ?? id;

  // Hydrate fields whenever the dialog opens (edit) or resets (create).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return;
    setFile(null);
    if (fileRef.current) fileRef.current.value = "";
    if (editing) {
      setKind(editing.kind);
      setAmount((editing.amountCents / 100).toFixed(2).replace(".", ","));
      setMemberId(editing.memberId);
      setCategoryId(editing.categoryId);
      setOccurredAt(editing.occurredAt);
      setDescription(editing.description);
    } else {
      setKind(prefill?.kind ?? "expense");
      setAmount(
        prefill?.amountCents != null
          ? (prefill.amountCents / 100).toFixed(2).replace(".", ",")
          : "",
      );
      setMemberId(prefill?.memberId ?? currentUserId);
      setCategoryId(prefill?.categoryId ?? categories[0]?.id ?? "other");
      setOccurredAt(prefill?.occurredAt ?? todayISO());
      setDescription(prefill?.description ?? "");
    }
  }, [open, editing, currentUserId, categories, prefill]);
  /* eslint-enable react-hooks/set-state-in-effect */

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amountCents = parseAmountToCents(amount);
    if (amountCents === null || amountCents <= 0) {
      toast.error("Montant invalide.");
      return;
    }
    setSubmitting(true);
    const input = {
      kind,
      amountCents,
      memberId,
      description,
      categoryId,
      occurredAt,
    };
    let txId: string;
    if (editing) {
      const result = await updateTransaction(editing.id, input);
      if (!result.ok) {
        setSubmitting(false);
        toast.error(result.error);
        return;
      }
      txId = editing.id;
    } else {
      const result = await createTransaction(input);
      if (!result.ok) {
        setSubmitting(false);
        toast.error(result.error);
        return;
      }
      txId = result.id;
    }

    if (file) {
      const fd = new FormData();
      fd.append("file", file);
      const up = await uploadAttachment(txId, fd);
      if (!up.ok) {
        setSubmitting(false);
        toast.error(up.error);
        return;
      }
    }

    setSubmitting(false);
    toast.success(editing ? "Opération modifiée." : "Opération ajoutée.");
    onSaved();
    onOpenChange(false);
  }

  async function removeAttachment(id: string) {
    const res = await deleteAttachment(id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Justificatif supprimé.");
    onSaved();
  }

  const memberLabel = kind === "expense" ? t.transactions.payer : t.transactions.receiver;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-heading">
            {editing ? t.transactions.edit : t.transactions.add}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t.transactions.title}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="min-w-0 space-y-4">
          {/* Kind toggle */}
          <div className="grid grid-cols-2 gap-2">
            {(["expense", "income"] as Kind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={cn(
                  "rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                  kind === k
                    ? k === "expense"
                      ? "border-negative/40 bg-negative/10 text-negative"
                      : "border-positive/40 bg-positive/10 text-positive"
                    : "border-border text-muted-foreground hover:bg-muted",
                )}
              >
                {k === "expense" ? t.transactions.expense : t.transactions.income}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="amount">{t.transactions.amount} (€)</Label>
              <Input
                id="amount"
                inputMode="decimal"
                placeholder="0,00"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="occurredAt">{t.transactions.date}</Label>
              <Input
                id="occurredAt"
                type="date"
                required
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>{memberLabel}</Label>
            <Select value={memberId} onValueChange={(v) => v && setMemberId(v)}>
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(v) => members.find((m) => m.id === v)?.name ?? ""}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>{t.transactions.category}</Label>
            <Select
              value={categoryId}
              onValueChange={(v) => v && setCategoryId(v)}
            >
              <SelectTrigger className="w-full">
                <SelectValue>{(v) => categoryLabelOf(v as string)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {categoryChoices.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">{t.transactions.description}</Label>
            <Textarea
              id="description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Attachments */}
          <div className="space-y-2">
            <Label>{t.transactions.attachment}</Label>
            {editing && attachments.length > 0 && (
              <ul className="space-y-1">
                {attachments.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-background/40 px-2 py-1.5 text-sm"
                  >
                    <a
                      href={`/api/attachments/${a.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-w-0 items-center gap-2 text-foreground hover:underline"
                    >
                      <FileText className="size-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{a.filename}</span>
                    </a>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t.common.delete}
                      onClick={() => removeAttachment(a.id)}
                    >
                      <X className="size-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex min-w-0 items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => fileRef.current?.click()}
              >
                <Paperclip className="size-4" />
                {t.transactions.addAttachment}
              </Button>
              {file && (
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                  {file.name}
                </span>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? t.common.saving : t.common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
