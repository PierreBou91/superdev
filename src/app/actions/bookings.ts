"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { booking } from "@/db/schema";
import { getSession } from "@/lib/session";
import { bookingInput, type BookingInput } from "@/lib/validators";
import { findConflicts } from "@/lib/bookings";

type ActionResult = { ok: true } | { ok: false; error: string };

function revalidate() {
  revalidatePath("/reservations");
  revalidatePath("/dashboard");
}

const OVERLAP_ERROR = "Ces dates chevauchent une réservation existante.";

async function existingRanges() {
  return db
    .select({
      id: booking.id,
      startDate: booking.startDate,
      endDate: booking.endDate,
    })
    .from(booking);
}

/** Normalize fields: a "séjour" has no renter/price. */
function normalize(input: BookingInput) {
  const isLocation = input.kind === "location";
  return {
    kind: input.kind,
    startDate: input.startDate,
    endDate: input.endDate,
    memberId: input.memberId,
    renterName: isLocation ? input.renterName : "",
    priceCents: isLocation ? (input.priceCents ?? null) : null,
    notes: input.notes,
  };
}

export async function createBooking(
  input: BookingInput,
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Non autorisé" };

  const parsed = bookingInput.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides" };
  }

  const conflicts = findConflicts(parsed.data, await existingRanges());
  if (conflicts.length > 0) return { ok: false, error: OVERLAP_ERROR };

  await db.insert(booking).values(normalize(parsed.data));
  revalidate();
  return { ok: true };
}

export async function updateBooking(
  id: string,
  input: BookingInput,
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Non autorisé" };

  const existing = await db.query.booking.findFirst({
    where: eq(booking.id, id),
  });
  if (!existing) return { ok: false, error: "Réservation introuvable" };

  const isOwner = existing.memberId === session.user.id;
  const isAdmin = session.user.role === "admin";
  if (!isOwner && !isAdmin) {
    return { ok: false, error: "Vous ne pouvez modifier que vos propres réservations." };
  }

  const parsed = bookingInput.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides" };
  }

  const conflicts = findConflicts(parsed.data, await existingRanges(), id);
  if (conflicts.length > 0) return { ok: false, error: OVERLAP_ERROR };

  await db
    .update(booking)
    .set({ ...normalize(parsed.data), updatedAt: new Date() })
    .where(eq(booking.id, id));
  revalidate();
  return { ok: true };
}

export async function deleteBooking(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Non autorisé" };

  const existing = await db.query.booking.findFirst({
    where: eq(booking.id, id),
  });
  if (!existing) return { ok: false, error: "Réservation introuvable" };

  const isOwner = existing.memberId === session.user.id;
  const isAdmin = session.user.role === "admin";
  if (!isOwner && !isAdmin) {
    return { ok: false, error: "Vous ne pouvez supprimer que vos propres réservations." };
  }

  await db.delete(booking).where(eq(booking.id, id));
  revalidate();
  return { ok: true };
}
