import { z } from "zod";
import { INTERVAL_MONTHS } from "@/lib/recurring";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide");

export const transactionInput = z.object({
  kind: z.enum(["expense", "income"]),
  amountCents: z
    .number()
    .int("Montant invalide")
    .positive("Le montant doit être positif")
    .max(1_000_000_00, "Montant trop élevé"),
  memberId: z.string().min(1, "Membre requis"),
  description: z.string().trim().max(500).default(""),
  categoryId: z.string().min(1, "Catégorie requise"),
  occurredAt: isoDate,
});
export type TransactionInput = z.infer<typeof transactionInput>;

/** Terms of a recurring expense. "From tomorrow on" is checked by the action. */
export const recurringExpenseInput = transactionInput
  .pick({
    memberId: true,
    amountCents: true,
    description: true,
    categoryId: true,
  })
  .extend({
    intervalMonths: z.literal(INTERVAL_MONTHS, "Fréquence invalide"),
    // Unlike `isoDate`, rejects impossible dates such as 31 February.
    nextOn: z.iso.date("Date invalide"),
  });
export type RecurringExpenseInput = z.infer<typeof recurringExpenseInput>;

/** Which rule to change, and the revision the member was looking at. */
export const recurringExpenseRef = z.object({
  id: z.string().min(1),
  revision: z.number().int().nonnegative(),
});
export type RecurringExpenseRef = z.infer<typeof recurringExpenseRef>;

export const bookingInput = z
  .object({
    kind: z.enum(["sejour", "location"]),
    startDate: isoDate,
    endDate: isoDate,
    memberId: z.string().min(1, "Membre requis"),
    renterName: z.string().trim().max(200).default(""),
    priceCents: z
      .number()
      .int("Montant invalide")
      .positive("Le montant doit être positif")
      .max(1_000_000_00, "Montant trop élevé")
      .nullable()
      .optional(),
    notes: z.string().trim().max(1000).default(""),
  })
  .refine((v) => v.endDate > v.startDate, {
    message: "La date de départ doit être après l’arrivée",
    path: ["endDate"],
  });
export type BookingInput = z.infer<typeof bookingInput>;

export const settlementInput = z
  .object({
    fromUserId: z.string().min(1, "Membre requis"),
    toUserId: z.string().min(1, "Membre requis"),
    amountCents: z
      .number()
      .int("Montant invalide")
      .positive("Le montant doit être positif"),
    note: z.string().trim().max(500).default(""),
    settledAt: isoDate,
  })
  .refine((v) => v.fromUserId !== v.toUserId, {
    message: "Les deux membres doivent être différents",
    path: ["toUserId"],
  });
export type SettlementInput = z.infer<typeof settlementInput>;
