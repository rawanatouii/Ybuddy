/** Nom du coach si la page de retour est son formulaire (/apply/jade-fit). */
export function coachOf(target: string | null): string | undefined {
  return target?.match(/^\/apply\/([a-z0-9-]{3,30})$/)?.[1];
}

/** N'accepte qu'un chemin interne : empêche une redirection vers un site pirate (open redirect). */
export function safeRedirect(target: string | null): string {
  return target && /^\/[a-z0-9]/i.test(target) ? target : '/';
}
