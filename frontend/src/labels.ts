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

export const ROLE_LABELS: Record<string, string> = { ADMIN: 'Admin', COACH: 'Coach', CLIENT: 'Client' };
