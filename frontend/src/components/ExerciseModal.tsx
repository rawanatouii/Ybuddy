import { useEffect, useRef } from 'react';
import { MUSCLE_LABELS } from '../labels';
import { X, Dumbbell } from 'lucide-react';

interface Exercise {
  name: string;
  muscleGroup?: string;
  videoUrl?: string;
  gifUrl?: string;
  description?: string;
  instructions?: string;
}

interface Props {
  exercise: Exercise | null;
  onClose: () => void;
}

export default function ExerciseModal({ exercise, onClose }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // RGAA 7.1 et 12.9 : le focus entre dans la fenêtre, y reste, puis revient au bouton d'origine
  useEffect(() => {
    if (!exercise) return;
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const items = dialogRef.current.querySelectorAll<HTMLElement>('button, video[controls], a[href]');
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus();
    };
  }, [exercise]);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!exercise) return null;

  const steps = exercise.instructions
    ? exercise.instructions.split('\n').filter(Boolean)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="exercise-title"
        className="bg-navy-900 border border-navy-700 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-navy-800">
          <div>
            <h2 id="exercise-title" className="text-lg font-bold text-white">{exercise.name}</h2>
            {exercise.muscleGroup && (
              <span className="text-xs text-gold-400">
                {MUSCLE_LABELS[exercise.muscleGroup] ?? exercise.muscleGroup}
              </span>
            )}
          </div>
          <button
            ref={closeRef}
            onClick={onClose}
            className="text-gray-300 hover:text-white transition-colors ml-4"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Video or image */}
        <div className="bg-black aspect-video flex items-center justify-center">
          {exercise.videoUrl ? (
            <video
              key={exercise.videoUrl}
              src={exercise.videoUrl}
              autoPlay={!reducedMotion}
              aria-label={`Démonstration : ${exercise.name}`}
              loop
              muted
              playsInline
              controls
              className="w-full h-full object-contain"
            />
          ) : exercise.gifUrl ? (
            <img
              src={exercise.gifUrl}
              alt={exercise.name}
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-gray-400">
              <Dumbbell className="w-10 h-10" aria-hidden="true" />
              <span className="text-sm">Pas de vidéo disponible</span>
            </div>
          )}
        </div>

        {/* Description */}
        {exercise.description && (
          <div className="px-5 pt-4">
            <p className="text-gray-300 text-sm leading-relaxed line-clamp-4">
              {exercise.description}
            </p>
          </div>
        )}

        {/* Instructions */}
        {steps.length > 0 && (
          <div className="px-5 py-4">
            <h3 className="text-sm font-semibold text-gold-400 uppercase tracking-wider mb-3">
              Instructions
            </h3>
            <ol className="space-y-2">
              {steps.map((step, i) => (
                <li key={i} className="flex gap-3 text-sm text-gray-300">
                  <span className="flex-shrink-0 w-5 h-5 rounded-full bg-gold-500/20 text-gold-400 flex items-center justify-center text-xs font-bold">
                    {i + 1}
                  </span>
                  <span>{step.replace(/^\d+\.\s*/, '')}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
