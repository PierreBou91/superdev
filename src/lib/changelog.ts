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
    version: "1.5",
    date: "2026-12-10",
    changes: [
      "Récurrences : une dépense régulière, comme l’assurance ou l’électricité, s’ajoute désormais toute seule à chaque échéance. Pour en créer une : « Dépenses & revenus », puis « Récurrences ».",
      "Une fois la récurrence créée, ne saisissez plus cette dépense à la main : elle serait comptée deux fois.",
      "Les opérations ajoutées automatiquement sont signalées par une icône et se modifient comme les autres.",
      "Modifier, mettre en pause ou supprimer une récurrence ne change jamais les opérations déjà ajoutées. Les dépenses passées se saisissent toujours à la main.",
    ],
  },
  {
    version: "1.4.1",
    date: "2026-11-28",
    changes: [
      "Mises à jour techniques et correctifs de sécurité — rien de visible dans l’application.",
    ],
  },
  {
    version: "1.4",
    date: "2026-08-02",
    changes: [
      "On peut désormais faire partie du 556 sans détenir de part : l’administrateur choisit, pour chaque membre, « Propriétaire » ou « Complice du 556 ».",
      "Un complice n’entre jamais dans le partage des dépenses et des revenus. Il peut malgré tout avancer une dépense — les propriétaires le remboursent alors intégralement — ou encaisser une somme pour le 556, qu’il leur reverse.",
      "Pour le reste, un complice est un membre comme les autres : il réserve, saisit des dépenses et enregistre des remboursements.",
      "Dans « Qui doit quoi », les complices sont signalés par un badge, avec une note rappelant comment leurs avances sont traitées.",
      "Bienvenue à Gaetane, première complice du 556 😉",
    ],
  },
  {
    version: "1.3.1",
    date: "2026-07-25",
    changes: [
      "Corrections techniques et fiabilisation des mises en ligne — rien de visible dans l’application.",
    ],
  },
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
