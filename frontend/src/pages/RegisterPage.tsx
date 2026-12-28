import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Dumbbell, Mail, Lock, User, Briefcase, Eye, EyeOff, MailCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePageTitle } from '../hooks/usePageTitle';
import { coachOf, safeRedirect } from '../safeRedirect';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const redirect = params.get('redirect');
  const loginUrl = redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : '/login';
  const [error, setError] = useState('');
  usePageTitle('Inscription');
  const [role, setRole] = useState<'CLIENT' | 'COACH'>('CLIENT');
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [form, setForm] = useState({
    email: '', password: '', name: '', slug: '', publicProfileName: '',
  });

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const mustVerify = await register({
        email: form.email,
        password: form.password,
        name: form.name,
        role,
        // Page du coach à rouvrir après la confirmation, même sur un autre appareil
        applyTo: role === 'CLIENT' ? coachOf(redirect) : undefined,
        // Champs réservés aux coachs, envoyés seulement s'ils sont remplis
        ...(role === 'COACH' && form.slug ? { slug: form.slug } : {}),
        ...(role === 'COACH' && form.publicProfileName ? { publicProfileName: form.publicProfileName } : {}),
      });
      if (mustVerify) {
        setEmailSent(true);
        return;
      }
      toast.success('Compte créé');
      navigate(safeRedirect(redirect));
    } catch (err: any) {
      const message = err.response?.data?.message;
      setError(Array.isArray(message) ? message.join('. ') : message || 'Inscription impossible, réessayez plus tard.');
    } finally {
      setLoading(false);
    }
  };

  if (emailSent) return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-navy-950 flex items-center justify-center p-6">
      <div className="card text-center max-w-md" role="status">
        <MailCheck className="w-14 h-14 text-gold-500 mx-auto mb-4" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-white mb-3">Confirmez votre adresse</h1>
        <p className="text-gray-300 mb-2">
          Un lien vient d'être envoyé à <span className="text-gold-400">{form.email}</span>. Il est valable 24 heures.
        </p>
        <p className="text-gray-400 text-sm mb-6">Rien reçu ? Vérifiez les indésirables, puis connectez-vous pour recevoir un nouveau lien.</p>
        <Link to={loginUrl} className="btn-outline inline-block">Aller à la connexion</Link>
      </div>
    </main>
  );

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-navy-950 flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <div className="flex items-center gap-2 mb-8">
          <Dumbbell className="text-gold-500 w-7 h-7" aria-hidden="true" />
          <span className="font-display text-2xl font-bold">Y<span className="text-gold-500">buddy</span></span>
        </div>

        <h1 className="text-3xl font-bold text-white mb-2">Créer un compte</h1>
        <p className="text-gray-400 mb-8">Choisissez votre profil, puis renseignez vos informations.</p>

        {/* RGAA 4.1 — Critère 11.1 : rôle du groupe via fieldset/legend */}
        <fieldset className="mb-8">
          <legend className="sr-only">Je suis</legend>
          <div className="flex gap-3">
            {(['CLIENT', 'COACH'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                aria-pressed={role === r}
                className={`flex-1 py-3 rounded-lg font-semibold text-sm transition-all border ${
                  role === r
                    ? 'bg-gold-500 text-navy-900 border-gold-500'
                    : 'bg-navy-800 text-gray-400 border-navy-600 hover:border-gold-500/50'
                }`}
              >
                {r === 'CLIENT' ? 'Je suis client' : 'Je suis coach'}
              </button>
            ))}
          </div>
        </fieldset>

        <form onSubmit={handleSubmit} className="space-y-4" aria-label="Formulaire d'inscription">
          {error && <p role="alert" className="card border-red-500/50 text-red-300 py-3">{error}</p>}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-name" className="block text-sm font-medium text-gray-300 mb-2">
                Nom complet <span className="text-red-400">(obligatoire)</span>
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
                <input
                  id="reg-name"
                  className="input-field pl-10"
                  placeholder="Jean Dupont"
                  value={form.name}
                  onChange={set('name')}
                  required
                  aria-required="true"
                  autoComplete="name"
                />
              </div>
            </div>
            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-gray-300 mb-2">
                Adresse email <span className="text-red-400">(obligatoire)</span>
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
                <input
                  id="reg-email"
                  type="email"
                  className="input-field pl-10"
                  placeholder="vous@exemple.com"
                  value={form.email}
                  onChange={set('email')}
                  required
                  aria-required="true"
                  autoComplete="email"
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium text-gray-300 mb-2">
              Mot de passe <span className="text-red-400">(obligatoire)</span>
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
              <input
                id="reg-password"
                type={showPass ? 'text' : 'password'}
                className="input-field pl-10 pr-10"
                aria-describedby="reg-password-hint"
                value={form.password}
                onChange={set('password')}
                minLength={12}
                maxLength={72}
                required
                aria-required="true"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                aria-label={showPass ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                aria-pressed={showPass}
              >
                {showPass ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>
            <p id="reg-password-hint" className="text-xs text-gray-400 mt-1">
              12 caractères minimum, avec une minuscule, une majuscule, un chiffre et un caractère spécial.
            </p>
          </div>

          {role === 'COACH' && (
            <div className="space-y-4 p-4 bg-navy-800/50 rounded-lg border border-navy-600">
              <p className="text-gold-400 text-sm font-medium" aria-live="polite">Paramètres du profil Coach</p>
              <div>
                <label htmlFor="reg-slug" className="block text-sm font-medium text-gray-300 mb-2">
                  Adresse de votre page
                </label>
                <div className="relative">
                  <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
                  <input
                    id="reg-slug"
                    className="input-field pl-10"
                    placeholder="jade-fit"
                    value={form.slug}
                    onChange={set('slug')}
                    pattern="[a-z0-9\-]{3,30}"
                    aria-describedby="reg-slug-hint"
                    title="3 à 30 lettres minuscules, chiffres ou tirets"
                  />
                </div>
                <p id="reg-slug-hint" className="text-xs text-gray-400 mt-1">
                  {window.location.host}/apply/{form.slug || 'votre-nom'} (minuscules, chiffres et tirets)
                </p>
              </div>
              <div>
                <label htmlFor="reg-headline" className="block text-sm font-medium text-gray-300 mb-2">
                  Accroche du profil
                </label>
                <input
                  id="reg-headline"
                  className="input-field"
                  placeholder="Entraînez-vous avec Jade"
                  value={form.publicProfileName}
                  onChange={set('publicProfileName')}
                  autoComplete="off"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-gold w-full flex items-center justify-center gap-2 py-3 mt-2"
            aria-busy={loading}
          >
            {loading
              ? <><div className="w-5 h-5 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" aria-hidden="true" /><span className="sr-only">Création du compte en cours…</span></>
              : 'Créer mon compte'}
          </button>
        </form>

        <p className="text-center text-gray-400 mt-6">
          Déjà un compte ?{' '}
          <Link to={loginUrl} className="text-gold-400 hover:text-gold-300 font-medium">Se connecter</Link>
        </p>
      </div>
    </main>
  );
}
