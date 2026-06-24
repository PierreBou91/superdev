"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, Pencil, Plus, Trash2 } from "lucide-react";
import type { Member } from "@/lib/members";
import type { SettlementRow } from "@/lib/queries";
import {
  createSettlement,
  updateSettlement,
  deleteSettlement,
} from "@/app/actions/settlements";
import { parseAmountToCents, formatCents, formatDate } from "@/lib/format";
import { t } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

function todayISO() {
  return new Date().toLocaleDateString("en-CA");
}

export function SettlementsManager({
  settlements,
  members,
  currentUserId,
  isAdmin,
}: {
  settlements: SettlementRow[];
  members: Member[];
  currentUserId: string;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SettlementRow | null>(null);
  const [deleting, setDeleting] = useState<SettlementRow | null>(null);

  function canEdit(s: SettlementRow) {
    return isAdmin || s.fromUserId === currentUserId || s.toUserId === currentUserId;
  }

  function openCreate() {
    setEditing(null);
    setOpen(true);
  }
  function openEdit(s: SettlementRow) {
    setEditing(s);
    setOpen(true);
  }

  async function confirmDelete() {
    if (!deleting) return;
    const res = await deleteSettlement(deleting.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Remboursement supprimé.");
    setDeleting(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={openCreate}>
          <Plus className="size-4" />
          {t.settlements.add}
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.settlements.date}</TableHead>
              <TableHead>Remboursement</TableHead>
              <TableHead>{t.settlements.note}</TableHead>
              <TableHead className="text-right">{t.settlements.amount}</TableHead>
              <TableHead className="text-right">{t.common.actions}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {settlements.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {formatDate(s.settledAt)}
                </TableCell>
                <TableCell>
                  <span className="flex items-center gap-2 text-sm">
                    <span className="font-medium text-negative">{s.fromName}</span>
                    <ArrowRight className="size-4 text-muted-foreground" />
                    <span className="font-medium text-positive">{s.toName}</span>
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {s.note || "—"}
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {formatCents(s.amountCents)}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    {canEdit(s) ? (
                      <>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t.common.edit}
                          onClick={() => openEdit(s)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t.common.delete}
                          onClick={() => setDeleting(s)}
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
            ))}
            {settlements.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-10 text-center text-muted-foreground"
                >
                  {t.settlements.empty}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <SettlementDialog
        open={open}
        onOpenChange={setOpen}
        members={members}
        currentUserId={currentUserId}
        editing={editing}
        onSaved={() => router.refresh()}
      />

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-heading">{t.common.delete}</DialogTitle>
            <DialogDescription>
              Ce remboursement sera définitivement supprimé.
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

function SettlementDialog({
  open,
  onOpenChange,
  members,
  currentUserId,
  editing,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  members: Member[];
  currentUserId: string;
  editing?: SettlementRow | null;
  onSaved: () => void;
}) {
  const [fromUserId, setFromUserId] = useState(currentUserId);
  const [toUserId, setToUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [settledAt, setSettledAt] = useState(todayISO());
  const [submitting, setSubmitting] = useState(false);

  // Hydrate fields whenever the dialog opens (edit) or resets (create).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return;
    if (editing) {
      setFromUserId(editing.fromUserId);
      setToUserId(editing.toUserId);
      setAmount((editing.amountCents / 100).toFixed(2).replace(".", ","));
      setNote(editing.note);
      setSettledAt(editing.settledAt);
    } else {
      setFromUserId(currentUserId);
      setToUserId("");
      setAmount("");
      setNote("");
      setSettledAt(todayISO());
    }
  }, [open, editing, currentUserId]);
  /* eslint-enable react-hooks/set-state-in-effect */

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amountCents = parseAmountToCents(amount);
    if (amountCents === null || amountCents <= 0) {
      toast.error("Montant invalide.");
      return;
    }
    if (fromUserId === toUserId) {
      toast.error("Les deux membres doivent être différents.");
      return;
    }
    setSubmitting(true);
    const payload = { fromUserId, toUserId, amountCents, note, settledAt };
    const res = editing
      ? await updateSettlement(editing.id, payload)
      : await createSettlement(payload);
    setSubmitting(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      editing ? "Remboursement modifié." : "Remboursement enregistré.",
    );
    onSaved();
    onOpenChange(false);
  }

  const memberName = (id: string) => members.find((m) => m.id === id)?.name ?? "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-heading">
            {editing ? t.settlements.edit : t.settlements.add}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t.settlements.title}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>{t.settlements.from}</Label>
              <Select value={fromUserId} onValueChange={(v) => v && setFromUserId(v)}>
                <SelectTrigger className="w-full">
                  <SelectValue>{(v) => memberName(v as string)}</SelectValue>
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
              <Label>{t.settlements.to}</Label>
              <Select value={toUserId} onValueChange={(v) => v && setToUserId(v)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t.common.none}>
                    {(v) => memberName(v as string)}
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
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="s-amount">{t.settlements.amount} (€)</Label>
              <Input
                id="s-amount"
                inputMode="decimal"
                placeholder="0,00"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="s-date">{t.settlements.date}</Label>
              <Input
                id="s-date"
                type="date"
                required
                value={settledAt}
                onChange={(e) => setSettledAt(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="s-note">{t.settlements.note}</Label>
            <Input
              id="s-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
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
