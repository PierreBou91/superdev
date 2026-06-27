/**
 * Release notes, shown on /nouveautes (newest first). Add one entry per
 * deployment. Dates are ISO "yyyy-mm-dd" (adjust to the real deploy dates).
 */
export type Release = {
  version: string;
  date: string;
  changes: string[];
};

export const RELEASES: Release[] = [
  {
    version: "1.3",
    date: "2026-06-27",
    changes: [
      "Réservations : un calendrier montre d’un coup d’œil les périodes occupées (colorées par membre) et libres.",
      "Création guidée d’une réservation — séjour ou location — avec sélection des dates ; les chevauchements sont empêchés.",
      "Vue liste des réservations, regroupées « à venir » et « passées ».",
      "Pour une location, enregistrement du revenu correspondant en un clic.",
    ],
  },
  {
    version: "1.2",
    date: "2026-06-27",
    changes: [
      "Renommage de l’application en « Au 556 ».",
      "Nouvelle page « Nouveautés » retraçant l’évolution de l’application.",
      "Nouvelle icône.",
      "Correction de l’affichage des noms de fichiers longs lors de l’ajout d’un justificatif.",
    ],
  },
  {
    version: "1.1",
    date: "2026-06-25",
    changes: [
      "Les remboursements peuvent désormais être modifiés.",
      "Catégories gérées par l’administrateur : ajout, renommage, archivage.",
      "Exports CSV (pour Excel) et archive ZIP avec les justificatifs.",
      "Aperçu des justificatifs directement dans l’application.",
      "Correction d’une boucle de redirection à la connexion.",
    ],
  },
  {
    version: "1.0",
    date: "2026-06-24",
    changes: [
      "Première version de l’application.",
      "Connexion sécurisée et gestion des membres par un administrateur.",
      "Saisie des dépenses et des revenus, avec justificatifs.",
      "Soldes « qui doit quoi » et remboursements suggérés.",
      "Suivi de la rentabilité (revenus vs dépenses).",
    ],
  },
];

export const CURRENT_VERSION = RELEASES[0].version;
