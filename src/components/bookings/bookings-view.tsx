"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { addDays } from "date-fns";
import { fr } from "date-fns/locale";
import { Plus, Pencil, Trash2, ArrowRight, Coins } from "lucide-react";
import type { Member } from "@/lib/members";
import type { BookingRow } from "@/lib/queries";
import { deleteBooking } from "@/app/actions/bookings";
import { nights } from "@/lib/bookings";
import { memberColor } from "@/lib/colors";
import { parseISODate, toISODate, formatISODate, formatCents } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BookingDialog } from "@/components/bookings/booking-dialog";
import {
  TransactionDialog,
  type TransactionPrefill,
} from "@/components/transactions/transaction-dialog";

type CategoryChoice = { id: string; label: string };

export function BookingsView({
  bookings,
  members,
  categories,
  currentUserId,
  isAdmin,
}: {
  bookings: BookingRow[];
  members: Member[];
  categories: CategoryChoice[];
  currentUserId: string;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BookingRow | null>(null);
  const [initialStart, setInitialStart] = useState<string | null>(null);
  const [detail, setDetail] = useState<BookingRow | null>(null);
  const [deleting, setDeleting] = useState<BookingRow | null>(null);
  const [incomePrefill, setIncomePrefill] = useState<TransactionPrefill | null>(
    null,
  );

  const todayISO = toISODate(new Date());

  function canEdit(b: BookingRow) {
    return isAdmin || b.memberId === currentUserId;
  }
  function openCreate(start?: string) {
    setEditing(null);
    setInitialStart(start ?? null);
    setDialogOpen(true);
  }
  function openEdit(b: BookingRow) {
    setDetail(null);
    setEditing(b);
    setInitialStart(null);
    setDialogOpen(true);
  }

  // Per-member coloured day modifiers for the calendar.
  const { modifiers, modifiersClassNames } = useMemo(() => {
    const mods: Record<string, Date[]> = {};
    const classes: Record<string, string> = {};
    for (const b of bookings) {
      const color = memberColor(b.memberId);
      const key = color.cell; // class string is a stable per-colour key
      const safeKey = "c" + key.replace(/[^a-z0-9]/gi, "");
      classes[safeKey] = color.cell;
      (mods[safeKey] ??= []);
      let d = parseISODate(b.startDate);
      const end = parseISODate(b.endDate);
      while (d < end) {
        mods[safeKey].push(d);
        d = addDays(d, 1);
      }
    }
    return { modifiers: mods, modifiersClassNames: classes };
  }, [bookings]);

  function onDayClick(day: Date) {
    const iso = toISODate(day);
    const found = bookings.find((b) => iso >= b.startDate && iso < b.endDate);
    if (found) setDetail(found);
    else openCreate(iso);
  }

  const membersWithBookings = useMemo(() => {
    const ids = new Set(bookings.map((b) => b.memberId));
    return members.filter((m) => ids.has(m.id));
  }, [bookings, members]);

  const upcoming = bookings
    .filter((b) => b.endDate >= todayISO)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const past = bookings
    .filter((b) => b.endDate < todayISO)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));

  async function confirmDelete() {
    if (!deleting) return;
    const res = await deleteBooking(deleting.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Réservation supprimée.");
    setDeleting(null);
    setDetail(null);
    router.refresh();
  }

  function recordIncome(b: BookingRow) {
    setDetail(null);
    setIncomePrefill({
      kind: "income",
      amountCents: b.priceCents ?? 0,
      memberId: b.memberId,
      categoryId: "rental_income",
      occurredAt: b.endDate,
      description: `Location ${b.renterName} (${formatISODate(b.startDate)} → ${formatISODate(b.endDate)})`,
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => openCreate()}>
          <Plus className="size-4" />
          {t.bookings.add}
        </Button>
      </div>

      <Tabs defaultValue="calendar">
        <TabsList>
          <TabsTrigger value="calendar">{t.bookings.calendar}</TabsTrigger>
          <TabsTrigger value="list">{t.bookings.list}</TabsTrigger>
        </TabsList>

        {/* Calendar */}
        <TabsContent value="calendar" className="space-y-4">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
            <Calendar
              mode="single"
              locale={fr}
              showOutsideDays
              modifiers={modifiers}
              modifiersClassNames={modifiersClassNames}
              onDayClick={onDayClick}
              className="rounded-xl border bg-card"
            />
            {membersWithBookings.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-muted-foreground">
                  {t.bookings.legend}
                </p>
                <ul className="space-y-1.5">
                  {membersWithBookings.map((m) => (
                    <li key={m.id} className="flex items-center gap-2 text-sm">
                      <span
                        className={cn(
                          "size-3 rounded-full",
                          memberColor(m.id).dot,
                        )}
                      />
                      {m.name}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </TabsContent>

        {/* List */}
        <TabsContent value="list" className="space-y-6">
          <BookingGroup
            title={t.bookings.upcoming}
            bookings={upcoming}
            canEdit={canEdit}
            onEdit={openEdit}
            onDelete={setDeleting}
            onIncome={recordIncome}
          />
          <BookingGroup
            title={t.bookings.past}
            bookings={past}
            canEdit={canEdit}
            onEdit={openEdit}
            onDelete={setDeleting}
            onIncome={recordIncome}
            muted
          />
        </TabsContent>
      </Tabs>

      {/* Create / edit */}
      <BookingDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        members={members}
        currentUserId={currentUserId}
        bookings={bookings}
        editing={editing}
        initialStart={initialStart}
        onSaved={() => router.refresh()}
      />

      {/* Detail (from calendar click) */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent>
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="font-heading">
                  {detail.kind === "sejour"
                    ? t.bookings.sejour
                    : t.bookings.location}
                </DialogTitle>
                <DialogDescription>
                  {formatISODate(detail.startDate)} →{" "}
                  {formatISODate(detail.endDate)} · {nightsLabel(detail)}
                </DialogDescription>
              </DialogHeader>
              <BookingDetails booking={detail} />
              <DialogFooter className="flex-wrap gap-2">
                {detail.kind === "location" && detail.priceCents != null && (
                  <Button
                    variant="outline"
                    onClick={() => recordIncome(detail)}
                  >
                    <Coins className="size-4" />
                    {t.bookings.recordIncome}
                  </Button>
                )}
                {canEdit(detail) && (
                  <>
                    <Button variant="ghost" onClick={() => openEdit(detail)}>
                      <Pencil className="size-4" />
                      {t.common.edit}
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => setDeleting(detail)}
                    >
                      <Trash2 className="size-4" />
                      {t.common.delete}
                    </Button>
                  </>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-heading">{t.common.delete}</DialogTitle>
            <DialogDescription>
              Cette réservation sera définitivement supprimée.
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

      {/* Income bridge (prefilled transaction dialog) */}
      <TransactionDialog
        open={!!incomePrefill}
        onOpenChange={(o) => !o && setIncomePrefill(null)}
        members={members}
        categories={categories}
        currentUserId={currentUserId}
        prefill={incomePrefill ?? undefined}
        onSaved={() => {
          setIncomePrefill(null);
          router.refresh();
        }}
      />
    </div>
  );
}

function nightsLabel(b: BookingRow): string {
  const n = nights(b.startDate, b.endDate);
  return `${n} ${n > 1 ? t.bookings.nights : t.bookings.night}`;
}

function BookingDetails({ booking }: { booking: BookingRow }) {
  return (
    <dl className="space-y-2 text-sm">
      <Row label={booking.kind === "sejour" ? t.bookings.stayingMember : t.bookings.hostMember}>
        <span className="flex items-center gap-2">
          <span className={cn("size-2.5 rounded-full", memberColor(booking.memberId).dot)} />
          {booking.memberName}
        </span>
      </Row>
      {booking.kind === "location" && booking.renterName && (
        <Row label={t.bookings.renter}>{booking.renterName}</Row>
      )}
      {booking.kind === "location" && booking.priceCents != null && (
        <Row label={t.bookings.price}>{formatCents(booking.priceCents)}</Row>
      )}
      {booking.notes && <Row label={t.bookings.notes}>{booking.notes}</Row>}
    </dl>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

function BookingGroup({
  title,
  bookings,
  canEdit,
  onEdit,
  onDelete,
  onIncome,
  muted,
}: {
  title: string;
  bookings: BookingRow[];
  canEdit: (b: BookingRow) => boolean;
  onEdit: (b: BookingRow) => void;
  onDelete: (b: BookingRow) => void;
  onIncome: (b: BookingRow) => void;
  muted?: boolean;
}) {
  return (
    <div className="space-y-2">
      <h2 className="font-heading text-sm font-medium text-muted-foreground">
        {title}
      </h2>
      {bookings.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.bookings.empty}</p>
      ) : (
        <ul className={cn("space-y-2", muted && "opacity-80")}>
          {bookings.map((b) => (
            <li
              key={b.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-card p-3"
            >
              <span
                className={cn("h-8 w-1 rounded-full", memberColor(b.memberId).dot)}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm font-medium">
                  {formatISODate(b.startDate)}
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                  {formatISODate(b.endDate)}
                  <span className="text-xs font-normal text-muted-foreground">
                    · {nightsLabel(b)}
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="secondary" className="font-normal">
                    {b.kind === "sejour" ? t.bookings.sejour : t.bookings.location}
                  </Badge>
                  <span className={cn("rounded-full px-2 py-0.5", memberColor(b.memberId).soft)}>
                    {b.memberName}
                  </span>
                  {b.kind === "location" && b.renterName && <span>· {b.renterName}</span>}
                  {b.kind === "location" && b.priceCents != null && (
                    <span className="font-medium text-foreground">
                      {formatCents(b.priceCents)}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1">
                {b.kind === "location" && b.priceCents != null && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t.bookings.recordIncome}
                    onClick={() => onIncome(b)}
                  >
                    <Coins className="size-4" />
                  </Button>
                )}
                {canEdit(b) && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t.common.edit}
                      onClick={() => onEdit(b)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t.common.delete}
                      onClick={() => onDelete(b)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
