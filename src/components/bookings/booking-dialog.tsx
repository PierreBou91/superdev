"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { subDays } from "date-fns";
import { fr } from "date-fns/locale";
import type { DateRange } from "react-day-picker";
import type { Member } from "@/lib/members";
import type { BookingRow } from "@/lib/queries";
import { createBooking, updateBooking } from "@/app/actions/bookings";
import { parseISODate, toISODate, parseAmountToCents } from "@/lib/format";
import { nights } from "@/lib/bookings";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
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

type Kind = "sejour" | "location";

export function BookingDialog({
  open,
  onOpenChange,
  members,
  currentUserId,
  bookings,
  editing,
  initialStart,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  members: Member[];
  currentUserId: string;
  bookings: BookingRow[];
  editing?: BookingRow | null;
  initialStart?: string | null;
  onSaved: () => void;
}) {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("sejour");
  const [range, setRange] = useState<DateRange | undefined>(undefined);
  const [memberId, setMemberId] = useState(currentUserId);
  const [renterName, setRenterName] = useState("");
  const [price, setPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return;
    if (editing) {
      setKind(editing.kind);
      setRange({
        from: parseISODate(editing.startDate),
        to: parseISODate(editing.endDate),
      });
      setMemberId(editing.memberId);
      setRenterName(editing.renterName);
      setPrice(
        editing.priceCents != null
          ? (editing.priceCents / 100).toFixed(2).replace(".", ",")
          : "",
      );
      setNotes(editing.notes);
    } else {
      setKind("sejour");
      setRange(initialStart ? { from: parseISODate(initialStart), to: undefined } : undefined);
      setMemberId(currentUserId);
      setRenterName("");
      setPrice("");
      setNotes("");
    }
  }, [open, editing, initialStart, currentUserId]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Occupied nights of other bookings: [start, end-1] inclusive (departure day stays free).
  const disabled = bookings
    .filter((b) => b.id !== editing?.id)
    .map((b) => ({
      from: parseISODate(b.startDate),
      to: subDays(parseISODate(b.endDate), 1),
    }));

  const memberName = (id: string) => members.find((m) => m.id === id)?.name ?? "";
  const nightCount =
    range?.from && range?.to
      ? nights(toISODate(range.from), toISODate(range.to))
      : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!range?.from || !range?.to) {
      toast.error("Sélectionnez les dates d’arrivée et de départ.");
      return;
    }
    let priceCents: number | null = null;
    if (kind === "location" && price.trim()) {
      priceCents = parseAmountToCents(price);
      if (priceCents === null || priceCents <= 0) {
        toast.error("Prix invalide.");
        return;
      }
    }
    setSubmitting(true);
    const input = {
      kind,
      startDate: toISODate(range.from),
      endDate: toISODate(range.to),
      memberId,
      renterName,
      priceCents,
      notes,
    };
    const res = editing
      ? await updateBooking(editing.id, input)
      : await createBooking(input);
    setSubmitting(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(editing ? "Réservation modifiée." : "Réservation enregistrée.");
    onSaved();
    router.refresh();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="min-w-0 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading">
            {editing ? t.bookings.edit : t.bookings.add}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t.bookings.title}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="min-w-0 space-y-4">
          {/* Kind toggle */}
          <div className="grid grid-cols-2 gap-2">
            {(["sejour", "location"] as Kind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={cn(
                  "rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                  kind === k
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:bg-muted",
                )}
              >
                {k === "sejour" ? t.bookings.sejour : t.bookings.location}
              </button>
            ))}
          </div>

          {/* Range picker */}
          <div className="flex flex-col items-center gap-1">
            <Calendar
              mode="range"
              selected={range}
              onSelect={setRange}
              disabled={disabled}
              excludeDisabled
              locale={fr}
              numberOfMonths={1}
              defaultMonth={range?.from ?? new Date()}
              className="rounded-lg border"
            />
            <p className="text-xs text-muted-foreground">
              {nightCount > 0
                ? `${nightCount} ${nightCount > 1 ? t.bookings.nights : t.bookings.night}`
                : t.bookings.selectDates}
            </p>
          </div>

          <div className="space-y-2">
            <Label>
              {kind === "sejour" ? t.bookings.stayingMember : t.bookings.hostMember}
            </Label>
            <Select value={memberId} onValueChange={(v) => v && setMemberId(v)}>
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

          {kind === "location" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="b-renter">{t.bookings.renter}</Label>
                <Input
                  id="b-renter"
                  placeholder={t.bookings.renterPlaceholder}
                  value={renterName}
                  onChange={(e) => setRenterName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="b-price">{t.bookings.price} (€)</Label>
                <Input
                  id="b-price"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="b-notes">{t.bookings.notes}</Label>
            <Textarea
              id="b-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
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
