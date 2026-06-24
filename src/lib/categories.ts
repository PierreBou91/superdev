import "server-only";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { category } from "@/db/schema";

export type CategoryOption = {
  id: string;
  label: string;
  archived: boolean;
};

/** All categories, ordered for display (admin view includes archived). */
export async function getCategories(): Promise<CategoryOption[]> {
  return db
    .select({
      id: category.id,
      label: category.label,
      archived: category.archived,
    })
    .from(category)
    .orderBy(asc(category.position), asc(category.label));
}

/** Active (non-archived) categories, for entry forms. */
export async function getActiveCategories(): Promise<CategoryOption[]> {
  return (await getCategories()).filter((c) => !c.archived);
}

/** Build an id→label lookup from a category list. */
export function categoryLabelMap(
  categories: CategoryOption[],
): Record<string, string> {
  return Object.fromEntries(categories.map((c) => [c.id, c.label]));
}

/** The default category id ("Autre") that always exists and can't be removed. */
export const DEFAULT_CATEGORY_ID = "other";

/** Default categories seeded by the migration (ids are stable slugs). */
export const DEFAULT_CATEGORIES: { id: string; label: string }[] = [
  { id: "taxes", label: "Taxes & impôts" },
  { id: "condo_fees", label: "Charges de copropriété" },
  { id: "utilities", label: "Énergie & eau" },
  { id: "insurance", label: "Assurance" },
  { id: "repairs", label: "Réparations & entretien" },
  { id: "furniture", label: "Mobilier & équipement" },
  { id: "cleaning", label: "Ménage" },
  { id: "rental_income", label: "Revenus locatifs" },
  { id: "other", label: "Autre" },
];
