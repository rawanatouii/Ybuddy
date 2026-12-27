import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { programsApi } from '../services/api';
import { ArrowLeft, Dumbbell, BedDouble, ChevronDown, ChevronUp } from 'lucide-react';
import ExerciseModal from '../components/ExerciseModal';
import { ChangeRequestForm, ChangeRequestSummary } from '../components/ChangeRequest';
import Spinner from '../components/Spinner';
import { MUSCLE_LABELS } from '../labels';
import { usePageTitle } from '../hooks/usePageTitle';

export default function ProgramViewPage() {
  const { id } = useParams<{ id: string }>();
  usePageTitle('Mon programme');
  const [program, setProgram] = useState<any>(null);
  const [openDay, setOpenDay] = useState<number | null>(0);
  const [loading, setLoading] = useState(true);
  const [modalEx, setModalEx] = useState<any>(null);

  const load = () => programsApi.getById(+id!).then((r) => setProgram(r.data));

  useEffect(() => { load().catch(() => setProgram(null)).finally(() => setLoading(false)); }, [id]);

  if (loading) return <Spinner />;
  if (!program) return <div className="text-center text-gray-400 pt-20">Programme introuvable.</div>;

  const sortedDays = [...(program.days || [])].sort((a: any, b: any) => a.dayNumber - b.dayNumber);

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <ExerciseModal exercise={modalEx} onClose={() => setModalEx(null)} />
      <Link to="/client" className="flex items-center gap-2 text-gray-400 hover:text-gold-400 mb-6 transition-colors">
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Retour à mon espace
      </Link>

      <div className="card border-gold-500/30 mb-8">
        <h1 className="text-2xl font-bold text-white mb-1">Votre programme d'entraînement</h1>
        <p className="text-gray-400 text-sm">Par {program.coach?.publicProfileName || program.coach?.name} · {program.duration}{program.version > 1 && ` · Version ${program.version}`}</p>
      </div>

      {program.pendingChange
        ? <ChangeRequestSummary change={program.pendingChange} title="Modification demandée, votre coach va répondre" />
        : !program.archived && <ChangeRequestForm program={program} onSent={load} />}

      <div className="space-y-3">
        {sortedDays.map((day: any, idx: number) => (
          <div key={day.id} className={`rounded-xl border overflow-hidden transition-all ${day.type === 'rest' ? 'border-navy-600' : 'border-navy-600 hover:border-gold-500/50'}`}>
            <button
              className="w-full flex items-center justify-between px-5 py-4 bg-navy-800"
              aria-expanded={day.type === 'rest' ? undefined : openDay === idx}
              onClick={() => setOpenDay(openDay === idx ? null : idx)}
            >
              <div className="flex flex-wrap items-center gap-3 text-left">
                {day.type === 'rest'
                  ? <BedDouble className="w-5 h-5 text-blue-400" aria-hidden="true" />
                  : <Dumbbell className="w-5 h-5 text-gold-500" aria-hidden="true" />}
                <span className="font-semibold text-white">Jour {day.dayNumber}{day.title && ` : ${day.title}`}</span>
                <span className={`badge ${day.type === 'rest' ? 'badge-gray' : 'badge-gold'}`}>
                  {day.type === 'rest' ? 'Repos' : `${day.exercises?.length || 0} exercice(s)`}
                </span>
              </div>
              {day.type !== 'rest' && (
                openDay === idx ? <ChevronUp className="w-4 h-4 text-gray-400" aria-hidden="true" /> : <ChevronDown className="w-4 h-4 text-gray-400" aria-hidden="true" />
              )}
            </button>

            {openDay === idx && day.type === 'workout' && (
              <div className="bg-navy-900 divide-y divide-navy-800">
                {day.exercises?.length === 0 && (
                  <p className="text-center text-gray-400 py-6 text-sm">Aucun exercice.</p>
                )}
                {day.exercises?.map((pe: any) => (
                  <button
                    type="button"
                    key={pe.id}
                    aria-label={`${pe.exercise.name}, ${pe.sets} séries de ${pe.reps} répétitions, voir la démonstration`}
                    className="w-full text-left flex items-center gap-4 px-5 py-4 hover:bg-navy-800/50 transition-colors"
                    onClick={() => setModalEx(pe.exercise)}
                  >
                    {pe.exercise.gifUrl ? (
                      <img src={pe.exercise.gifUrl} alt="" loading="lazy" className="w-16 h-16 rounded-lg object-cover bg-navy-800" />
                    ) : (
                      <div className="w-16 h-16 bg-navy-800 rounded-lg flex items-center justify-center">
                        <Dumbbell className="w-6 h-6 text-gold-500/50" aria-hidden="true" />
                      </div>
                    )}
                    <div className="flex-1">
                      <p className="font-medium text-white hover:text-gold-400 transition-colors">{pe.exercise.name}</p>
                      <p className="text-xs text-gold-400 mt-0.5">{MUSCLE_LABELS[pe.exercise.muscleGroup]}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-white font-semibold">{pe.sets} séries</p>
                      <p className="text-gold-400 text-sm">{pe.reps} répétitions</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
