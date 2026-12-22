/** Indicateur de chargement annoncé aux lecteurs d'écran (RGAA 7.5). */
export default function Spinner() {
  return (
    <div role="status" className="flex justify-center pt-20">
      <div className="w-8 h-8 border-2 border-gold-500 border-t-transparent rounded-full animate-spin" aria-hidden="true" />
      <span className="sr-only">Chargement en cours</span>
    </div>
  );
}
