import { useEffect } from 'react';

/** RGAA 8.5 et 8.6 : chaque écran a un titre propre, annoncé par les lecteurs d'écran. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | Ybuddy`;
  }, [title]);
}
