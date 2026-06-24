import { z } from "zod";
import { CATEGORY_KEYS } from "@/lib/categories";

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
  category: z.enum(CATEGORY_KEYS as [string, ...string[]]),
  occurredAt: isoDate,
});
export type TransactionInput = z.infer<typeof transactionInput>;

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
