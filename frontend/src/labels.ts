/** Libellés français des valeurs techniques renvoyées par l'API. */
export const MUSCLE_LABELS: Record<string, string> = {
  chest: 'Pectoraux',
  back: 'Dos',
  shoulders: 'Épaules',
  arms: 'Bras',
  legs: 'Jambes',
  glutes: 'Fessiers',
  core: 'Abdominaux',
  cardio: 'Cardio',
  full_body: 'Corps entier',
};

export const MUSCLE_GROUPS = Object.keys(MUSCLE_LABELS);

/** Motifs d'une demande de modification de programme. */
export const CHANGE_REASONS: Record<string, string> = {
  too_hard: 'Trop difficile',
  too_easy: 'Trop facile',
  pain: 'Douleur ou blessure',
  replace_exercise: 'Remplacer un exercice',
  schedule: 'Manque de temps ou de matériel',
  other: 'Autre',
};

export const ROLE_LABELS: Record<string, string> = { ADMIN: 'Admin', COACH: 'Coach', CLIENT: 'Client' };
