/** N'accepte qu'un chemin interne : empêche une redirection vers un site pirate (open redirect). */
export function safeRedirect(target: string | null): string {
  return target && /^\/[a-z0-9]/i.test(target) ? target : '/';
}
