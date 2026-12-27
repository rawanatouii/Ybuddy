import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { programsApi, exercisesApi } from '../services/api';
import { ArrowLeft, Dumbbell, BedDouble, Plus, Trash2, Send, Filter, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';
import ExerciseModal from '../components/ExerciseModal';
import ClientPanel from '../components/ClientPanel';
import { ChangeRequestSummary } from '../components/ChangeRequest';
import Spinner from '../components/Spinner';
import { TextField } from '../components/Field';
import { MUSCLE_GROUPS, MUSCLE_LABELS } from '../labels';
import { usePageTitle } from '../hooks/usePageTitle';

const errorText = (err: any, fallback: string) => [].concat(err.response?.data?.message || fallback).join('. ');

/** Séries et répétitions d'un exercice, enregistrées dès que le coach quitte le champ. */
function VolumeEditor({ pe, onSave }: { pe: any; onSave: (sets: number, reps: number) => Promise<void> }) {
  const [sets, setSets] = useState(String(pe.sets));
  const [reps, setReps] = useState(String(pe.reps));

  const save = async () => {
    if (Number(sets) === pe.sets && Number(reps) === pe.reps) return;
    try {
      await onSave(Number(sets), Number(reps));
    } catch {
      setSets(String(pe.sets));
      setReps(String(pe.reps));
    }
  };
  const field = (label: string, value: string, max: number, change: (v: string) => void) => (
    <label className="flex items-center gap-1.5 text-xs text-gray-300">
      <input
        type="number" min={1} max={max} value={value} aria-label={`${label}, ${pe.exercise.name}`}
        onChange={(e) => change(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        className="input-field !w-16 !px-2 !py-1 text-sm"
      />
      <span aria-hidden="true">{label.toLowerCase()}</span>
    </label>
  );

  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1">
      {field('Séries', sets, 20, setSets)}
      {field('Répétitions', reps, 200, setReps)}
    </div>
  );
}

/** Titre libre du jour, enregistré dès que le coach quitte le champ. */
function DayTitleEditor({ day, onSave }: { day: any; onSave: (title: string) => Promise<void> }) {
  const [title, setTitle] = useState(day.title ?? '');
  return (
    <div className="mb-3">
      <TextField
        id="day-title" label={`Titre du jour ${day.dayNumber}`} placeholder="Pull, jambes, cardio" maxLength={60} value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => { if (title.trim() !== (day.title ?? '')) onSave(title).catch(() => setTitle(day.title ?? '')); }}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      />
    </div>
  );
}

export default function ProgramBuilderPage() {
  const navigate = useNavigate();
  // Enregistrements en cours : l'envoi l'attend, sinon la modification faite juste avant serait perdue
  const lastSave = useRef<Promise<boolean>>(Promise.resolve(true));
  const { id } = useParams<{ id: string }>();
  const [program, setProgram] = useState<any>(null);
  const [exercises, setExercises] = useState<any[]>([]);
  const [filter, setFilter] = useState('all');
  const [activeDay, setActiveDay] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [addingEx, setAddingEx] = useState<number | null>(null);
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(10);
  usePageTitle('Création de programme');
  const [modalEx, setModalEx] = useState<any>(null);

  const load = async () => {
    const [prog, exs] = await Promise.all([
      programsApi.getById(+id!),
      exercisesApi.getAll(),
    ]);
    setProgram(prog.data);
    setExercises(exs.data);
  };

  useEffect(() => { setLoading(true); setActiveDay(0); load().catch(() => setProgram(null)).finally(() => setLoading(false)); }, [id]);

  const toggleDayType = async (day: any) => {
    const newType = day.type === 'rest' ? 'workout' : 'rest';
    try {
      await programsApi.setDayType(day.id, newType);
      await load();
    } catch { toast.error('Le jour n\'a pas été modifié'); }
  };

  const addExercise = async (exerciseId: number) => {
    if (!sortedDays[activeDay]) return;
    const day = sortedDays[activeDay];
    if (day.type === 'rest') { toast.error('Repassez d\'abord ce jour en entraînement'); return; }
    setAddingEx(exerciseId);
    try {
      await programsApi.addExercise(day.id, { exerciseId, sets, reps });
      await load();
      toast.success('Exercice ajouté');
    } catch (err: any) { toast.error([].concat(err.response?.data?.message || "L'exercice n'a pas été ajouté").join('. ')); }
    finally { setAddingEx(null); }
  };

  const persist = async (request: Promise<unknown>, fallback: string) => {
    const saving = request.then(load);
    const previous = lastSave.current;
    const tracked: Promise<boolean> = saving.then(() => previous, () => false);
    lastSave.current = tracked;
    // Une fois terminé, un échec déjà affiché ne doit pas bloquer l'envoi suivant
    tracked.then(() => { if (lastSave.current === tracked) lastSave.current = Promise.resolve(true); });
    try {
      await saving;
    } catch (err: any) {
      toast.error(errorText(err, fallback));
      throw err;
    }
  };

  const reviseProgram = async () => {
    try {
      const { data } = await programsApi.revise(+id!);
      navigate(`/coach/program/${data.id}`);
    } catch (err: any) { toast.error(errorText(err, 'Modification impossible, réessayez')); }
  };

  const removeExercise = async (peId: number) => {
    try {
      await programsApi.removeExercise(peId);
      await load();
    } catch { toast.error('L\'exercice n\'a pas été retiré'); }
  };

  const sendProgram = async () => {
    if (!(await lastSave.current)) return; // l'erreur est déjà affichée, le coach vérifie avant de renvoyer
    if (!confirm(program.version > 1
      ? 'Envoyer cette nouvelle version ? Elle remplacera le programme actuel du client.'
      : 'Envoyer ce programme au client ? Pour le changer ensuite, vous créerez une nouvelle version.')) return;
    setSending(true);
    try {
      await programsApi.send(+id!);
      toast.success('Programme envoyé au client');
      await load();
    } catch (err: any) { toast.error(err.response?.data?.message || "L'envoi a échoué"); }
    finally { setSending(false); }
  };

  if (loading) return <Spinner />;
  if (!program) return <div className="text-center text-gray-400 pt-20">Programme introuvable.</div>;

  const sortedDays = [...(program.days || [])].sort((a: any, b: any) => a.dayNumber - b.dayNumber);
  const currentDay = sortedDays[activeDay];
  const filteredExercises = filter === 'all' ? exercises : exercises.filter((e) => e.muscleGroup === filter);

  return (
    <div className="max-w-7xl mx-auto px-6 py-8">
      <ExerciseModal exercise={modalEx} onClose={() => setModalEx(null)} />
      <div className="flex flex-wrap gap-4 items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Link to="/coach" aria-label="Retour à mon espace coach" className="text-gray-400 hover:text-gold-400 transition-colors">
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-white">{program.version > 1 ? `Programme, version ${program.version}` : 'Création de programme'}</h1>
            <p className="text-gray-400 text-sm">Client : {program.client?.name} · {program.duration}</p>
          </div>
        </div>
        {!program.sent ? (
          <button onClick={sendProgram} disabled={sending} className="btn-gold flex items-center gap-2">
            {sending ? <div className="w-4 h-4 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" /> : <><Send className="w-4 h-4" aria-hidden="true" /> Envoyer au client</>}
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <span className="badge-green text-sm px-4 py-2">Envoyé au client</span>
            {!program.archived && (
              <button onClick={reviseProgram} className="btn-gold flex items-center gap-2">
                <Pencil className="w-4 h-4" aria-hidden="true" /> Modifier le programme
              </button>
            )}
          </div>
        )}
      </div>

      {program.pendingChange && <ChangeRequestSummary change={program.pendingChange} title="Modification demandée par le client" />}
      {program.client && <ClientPanel clientId={program.client.id} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Day calendar */}
        <div className="lg:col-span-1">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">Jours</h2>
          <div className="space-y-2">
            {sortedDays.map((day: any, idx: number) => (
              <div
                key={day.id}
                className={`rounded-xl border p-3 transition-all ${
                  activeDay === idx
                    ? 'border-gold-500 bg-gold-500/10'
                    : 'border-navy-700 bg-navy-800 hover:border-navy-500'
                }`}
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setActiveDay(idx)}
                    aria-pressed={activeDay === idx}
                    className="flex-1 flex items-center gap-2 text-left"
                  >
                    {day.type === 'rest'
                      ? <BedDouble className="w-4 h-4 text-blue-400" aria-hidden="true" />
                      : <Dumbbell className="w-4 h-4 text-gold-500" aria-hidden="true" />}
                    <span className="text-sm font-medium text-white break-words min-w-0">Jour {day.dayNumber}{day.title && ` : ${day.title}`}</span>
                    <span className={`text-xs ${day.type === 'rest' ? 'text-blue-400' : 'text-gold-400'}`}>
                      {day.type === 'rest' ? 'Repos' : `${day.exercises?.length || 0} exercice(s)`}
                    </span>
                  </button>
                  {!program.sent && (
                    <button
                      onClick={() => toggleDayType(day)}
                      aria-label={`Passer le jour ${day.dayNumber} en ${day.type === 'rest' ? 'entraînement' : 'repos'}`}
                      className={`text-xs px-2 py-0.5 rounded transition-all ${day.type === 'rest' ? 'bg-gold-500/20 text-gold-400 hover:bg-gold-500/40' : 'bg-blue-500/20 text-blue-400 hover:bg-blue-500/40'}`}
                    >
                      {day.type === 'rest' ? 'Entraînement' : 'Repos'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Middle: Current day exercises */}
        <div className="lg:col-span-1">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
            Exercices du jour {currentDay?.dayNumber}
          </h2>
          {currentDay && !program.sent && (
            <DayTitleEditor
              key={currentDay.id} day={currentDay}
              onSave={(title) => persist(programsApi.setDayTitle(currentDay.id, title), "Le titre n'a pas été enregistré")}
            />
          )}
          {currentDay?.type === 'rest' ? (
            <div className="card text-center py-10 text-gray-400">
              <BedDouble className="w-10 h-10 mx-auto mb-3 text-blue-400" aria-hidden="true" />
              <p>Jour de repos, aucun exercice</p>
              {!program.sent && (
                <button onClick={() => toggleDayType(currentDay)} className="btn-outline mt-4 text-sm">Passer en entraînement</button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {currentDay?.exercises?.length === 0 && (
                <div className="card text-center text-gray-400 py-6">Ajoutez des exercices depuis le catalogue</div>
              )}
              {currentDay?.exercises?.map((pe: any) => (
                <div key={pe.id} className="card flex items-center gap-3">
                  <button onClick={() => setModalEx(pe.exercise)} aria-label={`Voir la démonstration : ${pe.exercise.name}`} className="flex-shrink-0">
                    {pe.exercise.gifUrl ? (
                      <img src={pe.exercise.gifUrl} alt="" loading="lazy" className="w-12 h-12 rounded-lg object-cover hover:opacity-80 transition-opacity" />
                    ) : (
                      <div className="w-12 h-12 bg-navy-700 rounded-lg flex items-center justify-center hover:bg-navy-600 transition-colors">
                        <Dumbbell className="w-5 h-5 text-gold-500/50" aria-hidden="true" />
                      </div>
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{pe.exercise.name}</p>
                    {program.sent ? (
                      <p className="text-xs text-gold-400">{pe.sets} séries de {pe.reps}</p>
                    ) : (
                      <VolumeEditor
                        pe={pe}
                        onSave={(sets, reps) => persist(programsApi.updateExercise(pe.id, { sets, reps }), "Les séries n'ont pas été enregistrées")}
                      />
                    )}
                  </div>
                  {!program.sent && (
                    <button onClick={() => removeExercise(pe.id)} aria-label={`Retirer ${pe.exercise.name}`} className="text-red-400 hover:text-red-300 transition-colors p-1">
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Exercise catalogue */}
        <div className="lg:col-span-1">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" aria-hidden="true" /> Catalogue
            </h2>
          </div>
          {!program.sent && (
            <div className="grid grid-cols-2 gap-3 mb-3">
              <TextField id="builder-sets" label="Séries" type="number" min={1} max={20} value={sets} onChange={(e) => setSets(Number(e.target.value))} />
              <TextField id="builder-reps" label="Répétitions" type="number" min={1} max={200} value={reps} onChange={(e) => setReps(Number(e.target.value))} />
            </div>
          )}
          <div className="flex flex-wrap gap-1.5 mb-3" role="group" aria-label="Filtrer par groupe musculaire">
            {['all', ...MUSCLE_GROUPS].map((g) => (
              <button
                key={g}
                onClick={() => setFilter(g)}
                aria-pressed={filter === g}
                className={`text-xs px-2.5 py-1 rounded-full transition-all ${
                  filter === g ? 'bg-gold-500 text-navy-900 font-semibold' : 'bg-navy-700 text-gray-400 hover:bg-navy-600'
                }`}
              >
                {g === 'all' ? 'Tous' : MUSCLE_LABELS[g]}
              </button>
            ))}
          </div>
          <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {filteredExercises.length === 0 && (
              <p className="text-center text-gray-400 py-6 text-sm">Aucun exercice trouvé.</p>
            )}
            {filteredExercises.map((ex: any) => (
              <div key={ex.id} className="card flex items-center gap-3 py-3">
                <button onClick={() => setModalEx(ex)} aria-label={`Voir la démonstration : ${ex.name}`} className="flex-shrink-0">
                  {ex.gifUrl ? (
                    <img src={ex.gifUrl} alt="" loading="lazy" className="w-10 h-10 rounded-lg object-cover hover:opacity-80 transition-opacity" />
                  ) : (
                    <div className="w-10 h-10 bg-navy-700 rounded-lg flex items-center justify-center hover:bg-navy-600 transition-colors">
                      <Dumbbell className="w-4 h-4 text-gold-500/50" aria-hidden="true" />
                    </div>
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{ex.name}</p>
                  <p className="text-xs text-gold-400">{MUSCLE_LABELS[ex.muscleGroup]}</p>
                </div>
                <button
                  onClick={() => addExercise(ex.id)}
                  disabled={addingEx === ex.id || program.sent}
                  aria-label={`Ajouter ${ex.name} au jour ${currentDay?.dayNumber}`}
                  className="text-gold-400 hover:text-gold-300 transition-colors flex-shrink-0 disabled:opacity-40"
                >
                  {addingEx === ex.id ? <div className="w-4 h-4 border border-gold-500 border-t-transparent rounded-full animate-spin" /> : <Plus className="w-5 h-5" aria-hidden="true" />}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
