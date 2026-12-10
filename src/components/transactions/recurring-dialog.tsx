"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { RecurringExpenseRow } from "@/lib/queries";
import type { RecurringExpenseInput } from "@/lib/validators";
import {
  createRecurringExpense,
  updateRecurringExpense,
} from "@/app/actions/recurring";
import {
  dayAfter,
  INTERVAL_MONTHS,
  type IntervalMonths,
} from "@/lib/recurring";
import { formatLongISODate, parseAmountToCents } from "@/lib/format";
import { t } from "@/lib/i18n";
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

/**
 * The connection or the server failed, so the change may or may not have been
 * made. Refreshing is left to the member: with the server out of reach, Next
 * would swap this page, and the message, for the browser's error page.
 */
export function toastNoAnswer(refresh: () => void) {
  toast.error(t.recurring.noAnswer, {
    duration: 15_000,
    action: { label: t.common.refresh, onClick: refresh },
  });
}

type FormProps = {
  members: { id: string; name: string }[];
  categories: { id: string; label: string }[];
  currentUserId: string;
  today: string;
  editing: RecurringExpenseRow | null;
  onChanged: () => void;
};

export function RecurringDialog({
  open,
  onOpenChange,
  ...form
}: FormProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Taller than a phone with the keyboard up, hence the scroll. */}
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">
            {form.editing ? t.recurring.edit : t.recurring.add}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t.recurring.subtitle}
          </DialogDescription>
        </DialogHeader>
        {/* Unmounts on close, so every opening starts from fresh values. The
            key covers opening another rule during the closing animation. */}
        <RecurringForm
          key={form.editing?.id ?? "new"}
          {...form}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function RecurringForm({
  members,
  categories,
  currentUserId,
  today,
  editing,
  onChanged,
  onClose,
}: FormProps & { onClose: () => void }) {
  const [amount, setAmount] = useState(
    editing ? (editing.amountCents / 100).toFixed(2).replace(".", ",") : "",
  );
  const [nextOn, setNextOn] = useState(editing?.nextOn ?? "");
  const [intervalMonths, setIntervalMonths] = useState<IntervalMonths>(
    editing?.intervalMonths ?? 1,
  );
  const [memberId, setMemberId] = useState(editing?.memberId ?? currentUserId);
  const [categoryId, setCategoryId] = useState(
    editing?.categoryId ?? categories[0]?.id ?? "other",
  );
  const [description, setDescription] = useState(editing?.description ?? "");
  const [submitting, setSubmitting] = useState(false);

  // Keep showing the rule's category even once it's archived.
  const categoryChoices =
    editing && !categories.some((c) => c.id === editing.categoryId)
      ? [
          {
            id: editing.categoryId,
            label: editing.categoryLabel ?? editing.categoryId,
          },
          ...categories,
        ]
      : categories;

  // A paused rule may keep its past date: resuming skips it.
  const tooEarly =
    nextOn !== "" && nextOn <= today && nextOn !== editing?.nextOn;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amountCents = parseAmountToCents(amount);
    if (amountCents === null || amountCents <= 0) {
      toast.error(t.common.invalidAmount);
      return;
    }
    if (tooEarly) {
      toast.error(t.recurring.tooEarly);
      return;
    }

    const input: RecurringExpenseInput = {
      amountCents,
      nextOn,
      intervalMonths,
      memberId,
      categoryId,
      description,
    };
    setSubmitting(true);
    try {
      const result = editing
        ? await updateRecurringExpense(editing.id, editing.revision, input)
        : await createRecurringExpense(input);
      if (!result.ok) {
        toast.error(result.error);
        // A refused new rule can be corrected here. An edit is refused
        // because the rule changed meanwhile, and would keep failing with the
        // revision this form loaded: show the current rule instead.
        if (!editing) return;
      } else {
        toast.success(editing ? t.recurring.edited : t.recurring.added);
      }
    } catch {
      // Close rather than invite a second "save", which could create the rule
      // twice.
      toastNoAnswer(onChanged);
      onClose();
      return;
    } finally {
      setSubmitting(false);
    }
    onChanged();
    onClose();
  }

  return (
    <form onSubmit={submit} className="min-w-0 space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="r-amount">{t.transactions.amount} (€)</Label>
          <Input
            id="r-amount"
            inputMode="decimal"
            placeholder="0,00"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="r-next-on">{t.recurring.nextOn}</Label>
          <Input
            id="r-next-on"
            type="date"
            required
            min={editing ? undefined : dayAfter(today)}
            value={nextOn}
            onChange={(e) => setNextOn(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>{t.recurring.frequency}</Label>
        <Select
          value={String(intervalMonths)}
          onValueChange={(v) => v && setIntervalMonths(Number(v) as IntervalMonths)}
        >
          <SelectTrigger className="w-full">
            <SelectValue>
              {(v) => t.recurring.frequencies[Number(v) as IntervalMonths]}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {INTERVAL_MONTHS.map((months) => (
              <SelectItem key={months} value={String(months)}>
                {t.recurring.frequencies[months]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>{t.transactions.payer}</Label>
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
        <Select value={categoryId} onValueChange={(v) => v && setCategoryId(v)}>
          <SelectTrigger className="w-full">
            <SelectValue>
              {(v) => categoryChoices.find((c) => c.id === v)?.label ?? ""}
            </SelectValue>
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
        <Label htmlFor="r-description">{t.transactions.description}</Label>
        <Textarea
          id="r-description"
          rows={2}
          maxLength={500}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <FormNote editing={!!editing} nextOn={nextOn} tooEarly={tooEarly} />

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          {t.common.cancel}
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? t.common.saving : t.common.save}
        </Button>
      </DialogFooter>
    </form>
  );
}

function FormNote({
  editing,
  nextOn,
  tooEarly,
}: {
  editing: boolean;
  nextOn: string;
  tooEarly: boolean;
}) {
  if (tooEarly) {
    return <p className="text-sm text-negative">{t.recurring.tooEarly}</p>;
  }
  if (editing) {
    return (
      <p className="text-sm text-muted-foreground">{t.recurring.editHint}</p>
    );
  }
  if (!nextOn) return null;
  return (
    <p className="text-sm font-medium">
      {t.recurring.firstEntry(formatLongISODate(nextOn))}
    </p>
  );
}
