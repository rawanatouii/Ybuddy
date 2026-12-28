import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { coachesApi, clientsApi, requestsApi } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { Dumbbell, User, ChevronRight, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { SelectField, TextField } from '../components/Field';
import { usePageTitle } from '../hooks/usePageTitle';

const GOALS = ['Prise de masse', 'Sèche', 'Perte de poids', 'Maintien', 'Performance', 'Remise en forme'];
const ACTIVITY = ['Sédentaire', 'Légèrement actif', 'Modérément actif', 'Très actif', 'Extrêmement actif'];
const DIETS = ['Classique', 'Végétarien', 'Végan', 'Restauration rapide', 'Cétogène', 'Méditerranéen'];
const DISEASES = ['Aucune', 'Diabète', 'Hypertension', 'Asthme', 'Problème cardiaque', 'Autre'];
const INJURIES = ['Aucune', 'Genou', 'Dos', 'Épaule', 'Cheville', 'Autre'];
const OTHER = 'Autre';
const FREQ = [3, 4, 5];
const STEPS = ['Informations personnelles', 'Santé et objectifs', 'Mode de vie et consentement'];

export default function ApplyPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const [coach, setCoach] = useState<any>(null);
  const [notFound, setNotFound] = useState(false);
  const [step, setStep] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [form, setForm] = useState({
    name: '', age: '', height: '', weight: '', work: '', goal: GOALS[0],
    diseases: DISEASES[0], injuries: INJURIES[0], activityLevel: ACTIVITY[0],
    diseasesOther: '', injuriesOther: '', diet: DIETS[0], workoutFrequency: 3, healthConsent: false,
  });

  usePageTitle('Demande de coaching');

  useEffect(() => {
    coachesApi.getBySlug(slug!).then((r) => setCoach(r.data)).catch(() => setNotFound(true));
  }, [slug]);

  // Le nom donné à l'inscription est repris, et reste modifiable
  useEffect(() => {
    if (user?.name) setForm((f) => (f.name ? f : { ...f, name: user.name! }));
  }, [user]);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const goTo = (next: number) => {
    // On ne passe à l'étape suivante que si les champs de l'étape courante sont valides
    if (next > step && !formRef.current?.reportValidity()) return;
    setStep(next);
    setTimeout(() => headingRef.current?.focus(), 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 3) { goTo(step + 1); return; }
    setLoading(true);
    setError('');
    try {
      const { diseasesOther, injuriesOther, ...profile } = form;
      await clientsApi.saveProfile({
        ...profile,
        diseases: form.diseases === OTHER ? `Autre : ${diseasesOther.trim()}` : form.diseases,
        injuries: form.injuries === OTHER ? `Autre : ${injuriesOther.trim()}` : form.injuries,
        work: form.work || undefined,
        age: Number(form.age),
        height: form.height ? Number(form.height) : undefined,
        weight: form.weight ? Number(form.weight) : undefined,
      });
      await requestsApi.create(slug!);
      setSubmitted(true);
    } catch (err: any) {
      const message = err.response?.data?.message;
      setError(Array.isArray(message) ? message.join('. ') : message || 'Une erreur est survenue, réessayez.');
      toast.error("La demande n'a pas été envoyée");
    } finally {
      setLoading(false);
    }
  };

  if (submitted) return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-navy-950 flex items-center justify-center p-6">
      <div className="text-center max-w-md" role="status">
        <CheckCircle className="w-20 h-20 text-green-400 mx-auto mb-6" aria-hidden="true" />
        <h1 className="text-3xl font-bold text-white mb-3">Demande envoyée</h1>
        <p className="text-gray-300 mb-6">
          Votre formulaire a été transmis à <span className="text-gold-400">{coach?.publicProfileName || coach?.name}</span>.
          Vous recevrez un e-mail dès sa réponse.
        </p>
        <Link to="/client" className="btn-gold">Aller à mon espace</Link>
      </div>
    </main>
  );

  if (notFound) return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-navy-950 flex items-center justify-center p-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-white mb-3">Coach introuvable</h1>
        <p className="text-gray-300 mb-6">Vérifiez le lien que votre coach vous a transmis.</p>
        <Link to="/" className="btn-outline">Retour à l'accueil</Link>
      </div>
    </main>
  );

  const back = `?redirect=${encodeURIComponent(`/apply/${slug}`)}`;

  return (
    <div className="min-h-screen bg-navy-950">
      <header className="bg-navy-800 border-b border-navy-700 px-6 py-4 flex items-center gap-3">
        <Dumbbell className="text-gold-500 w-7 h-7" aria-hidden="true" />
        <span className="font-display text-2xl font-bold">Y<span className="text-gold-500">buddy</span></span>
      </header>

      <main id="main-content" tabIndex={-1} className="max-w-2xl mx-auto px-6 py-12">
        <h1 className="text-2xl font-bold text-white mb-6">Demande de coaching</h1>

        {coach && (
          <div className="card border-gold-500/30 mb-8 flex items-center gap-4">
            <div className="w-14 h-14 bg-gold-500/20 rounded-full flex items-center justify-center">
              <User className="w-7 h-7 text-gold-500" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm text-gray-300">Votre futur coach</p>
              <p className="text-xl font-bold text-white">{coach.publicProfileName || coach.name}</p>
              <p className="text-gold-400 text-sm">@{coach.slug}</p>
            </div>
          </div>
        )}

        {!user && (
          <div className="card border-yellow-500/30 mb-6 text-center">
            <p className="text-yellow-400 mb-3">Un compte client est nécessaire pour envoyer votre demande.</p>
            <div className="flex gap-3 justify-center">
              <Link to={`/register${back}`} className="btn-gold text-sm">Créer un compte</Link>
              <Link to={`/login${back}`} className="btn-outline text-sm">Se connecter</Link>
            </div>
          </div>
        )}

        {user && user.role !== 'CLIENT' && (
          <p role="alert" className="card text-yellow-400 mb-6">Seul un compte client peut envoyer une demande.</p>
        )}

        {user?.role === 'CLIENT' && (
          <>
            <div className="flex items-center gap-2 mb-4" aria-hidden="true">
              {STEPS.map((label, i) => (
                <div key={label} className={`flex-1 h-1.5 rounded-full transition-all ${i < step ? 'bg-gold-500' : 'bg-navy-700'}`} />
              ))}
            </div>

            <form ref={formRef} onSubmit={handleSubmit} className="space-y-6" aria-label="Demande de coaching">
              <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold text-white">
                Étape {step} sur {STEPS.length} : {STEPS[step - 1]}
              </h2>

              {error && <p role="alert" className="card border-red-500/50 text-red-300">{error}</p>}

              {step === 1 && (
                <div className="space-y-4">
                  <TextField id="apply-name" label="Nom complet" value={form.name} onChange={set('name')} required maxLength={100} autoComplete="name" />
                  <div className="grid sm:grid-cols-2 gap-4">
                    <TextField id="apply-age" label="Âge" type="number" min={15} max={100} value={form.age} onChange={set('age')} required hint="15 ans minimum" />
                    <TextField id="apply-work" label="Profession" value={form.work} onChange={set('work')} />
                    <TextField id="apply-height" label="Taille (cm)" type="number" min={100} max={250} value={form.height} onChange={set('height')} />
                    <TextField id="apply-weight" label="Poids (kg)" type="number" min={30} max={300} value={form.weight} onChange={set('weight')} />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="grid sm:grid-cols-2 gap-4">
                  <SelectField id="apply-goal" label="Objectif principal" value={form.goal} onChange={set('goal')}>
                    {GOALS.map((g) => <option key={g}>{g}</option>)}
                  </SelectField>
                  <SelectField id="apply-activity" label="Niveau d'activité" value={form.activityLevel} onChange={set('activityLevel')}>
                    {ACTIVITY.map((a) => <option key={a}>{a}</option>)}
                  </SelectField>
                  <SelectField id="apply-diseases" label="Problème de santé" value={form.diseases} onChange={set('diseases')}>
                    {DISEASES.map((d) => <option key={d}>{d}</option>)}
                  </SelectField>
                  <SelectField id="apply-injuries" label="Blessure" value={form.injuries} onChange={set('injuries')}>
                    {INJURIES.map((i) => <option key={i}>{i}</option>)}
                  </SelectField>
                  {form.diseases === OTHER && (
                    <TextField id="apply-diseases-other" label="Précisez le problème de santé" value={form.diseasesOther} onChange={set('diseasesOther')} required pattern=".*\S.*" maxLength={200} />
                  )}
                  {form.injuries === OTHER && (
                    <TextField id="apply-injuries-other" label="Précisez la blessure" value={form.injuriesOther} onChange={set('injuriesOther')} required pattern=".*\S.*" maxLength={200} />
                  )}
                </div>
              )}

              {step === 3 && (
                <div className="space-y-5">
                  <SelectField id="apply-diet" label="Alimentation" value={form.diet} onChange={set('diet')}>
                    {DIETS.map((d) => <option key={d}>{d}</option>)}
                  </SelectField>

                  <fieldset>
                    <legend className="block text-sm text-gray-300 mb-3">Nombre d'entraînements par semaine</legend>
                    <div className="flex gap-3">
                      {FREQ.map((f) => (
                        <button
                          key={f}
                          type="button"
                          aria-pressed={form.workoutFrequency === f}
                          onClick={() => setForm((prev) => ({ ...prev, workoutFrequency: f }))}
                          className={`flex-1 py-3 rounded-lg font-bold text-lg transition-all border ${
                            form.workoutFrequency === f
                              ? 'bg-gold-500 text-navy-900 border-gold-500'
                              : 'bg-navy-800 text-gray-300 border-navy-600'
                          }`}
                        >
                          {f} fois
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  {/* RGPD art. 9 : consentement explicite, case non cochée par défaut, retrait possible */}
                  <div className="card border-gold-500/40">
                    <label htmlFor="apply-consent" className="flex gap-3 text-sm text-gray-200 cursor-pointer">
                      <input
                        id="apply-consent"
                        type="checkbox"
                        className="mt-1 w-5 h-5 flex-shrink-0 accent-yellow-500"
                        checked={form.healthConsent}
                        onChange={(e) => setForm((f) => ({ ...f, healthConsent: e.target.checked }))}
                        aria-describedby="apply-consent-detail"
                        required
                      />
                      <span>
                        J'accepte que mes données de santé soient utilisées pour construire mon programme.{' '}
                        <span className="text-red-400">(obligatoire)</span>
                      </span>
                    </label>
                    <p id="apply-consent-detail" className="text-xs text-gray-400 mt-3">
                      Elles ne sont visibles que par vous et par le coach sollicité. Vous pouvez les effacer à tout
                      moment depuis votre espace.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                {step > 1 && (
                  <button type="button" onClick={() => goTo(step - 1)} className="btn-outline flex-1">Retour</button>
                )}
                <button type="submit" disabled={loading} aria-busy={loading} className="btn-gold flex-1 flex items-center justify-center gap-2">
                  {step < 3 ? <>Suivant <ChevronRight className="w-4 h-4" aria-hidden="true" /></> : loading ? 'Envoi en cours' : 'Envoyer ma demande'}
                </button>
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
