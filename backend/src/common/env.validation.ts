/**
 * Contrôle de la configuration au démarrage (OWASP A02 et A04).
 * L'API refuse de démarrer avec un secret absent, trop court ou laissé à sa valeur d'exemple.
 */
export function validateEnv(env: Record<string, any>) {
  const errors: string[] = [];

  for (const key of ['DB_HOST', 'DB_PORT', 'DB_USERNAME', 'DB_PASSWORD', 'DB_DATABASE', 'JWT_SECRET']) {
    if (!env[key]) errors.push(`${key} est obligatoire`);
  }
  if (env.JWT_SECRET && (env.JWT_SECRET.length < 32 || env.JWT_SECRET.startsWith('CHANGE_ME'))) {
    errors.push('JWT_SECRET doit être une valeur aléatoire de 32 caractères minimum');
  }
  if (env.ADMIN_EMAIL && (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 12)) {
    errors.push('ADMIN_PASSWORD doit contenir 12 caractères minimum');
  }
  if (env.SMTP_HOST) {
    for (const key of ['SMTP_USER', 'SMTP_PASS', 'SMTP_FROM']) {
      if (!env[key]) errors.push(`${key} est obligatoire quand SMTP_HOST est défini`);
    }
    if (/@example\.(com|org)|@localhost/.test(String(env.SMTP_FROM))) {
      errors.push('SMTP_FROM doit être un expéditeur réel, validé chez le fournisseur SMTP');
    }
  }
  if (env.NODE_ENV === 'production') {
    if (String(env.DB_PASSWORD).startsWith('CHANGE_ME')) errors.push('DB_PASSWORD doit être changé en production');
    if (!String(env.FRONTEND_URL || '').startsWith('https://')) {
      errors.push('FRONTEND_URL doit être en https:// en production');
    }
  }

  if (errors.length) throw new Error(`Configuration invalide :\n- ${errors.join('\n- ')}`);
  return env;
}
