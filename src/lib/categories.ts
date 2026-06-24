/**
 * Transaction categories, shared by the DB enum, forms, and reports.
 * Keep keys stable (stored in DB); labels are French display strings.
 */
export const CATEGORIES = {
  taxes: "Taxes & impôts",
  condo_fees: "Charges de copropriété",
  utilities: "Énergie & eau",
  insurance: "Assurance",
  repairs: "Réparations & entretien",
  furniture: "Mobilier & équipement",
  cleaning: "Ménage",
  rental_income: "Revenus locatifs",
  other: "Autre",
} as const;

export type CategoryKey = keyof typeof CATEGORIES;

export const CATEGORY_KEYS = Object.keys(CATEGORIES) as CategoryKey[];

export function categoryLabel(key: string): string {
  return (CATEGORIES as Record<string, string>)[key] ?? key;
}
