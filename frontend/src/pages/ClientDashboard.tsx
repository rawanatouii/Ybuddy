import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { clientsApi, requestsApi, programsApi } from '../services/api';
import { Link } from 'react-router-dom';
import { Clock, Dumbbell, CheckCircle, Calendar, User, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import Spinner from '../components/Spinner';
import { usePageTitle } from '../hooks/usePageTitle';

const statusBadge = (s: string) => {
  if (s === 'approved') return <span className="badge-green">Acceptée</span>;
  if (s === 'rejected') return <span className="badge-red">Refusée</span>;
  return <span className="badge-gray flex items-center gap-1"><Clock className="w-3 h-3" aria-hidden="true" /> En attente</span>;
};

export default function ClientDashboard() {
  const { user } = useAuth();
  usePageTitle('Mon espace client');
  const [profile, setProfile] = useState<any>(null);
  const [requests, setRequests] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      clientsApi.getProfile().then((r) => setProfile(r.data)).catch(() => null),
      requestsApi.getClientRequests().then((r) => setRequests(r.data)).catch(() => []),
      programsApi.getClientPrograms().then((r) => setPrograms(r.data)).catch(() => []),
    ]).finally(() => setLoading(false));
  }, []);

  const withdrawConsent = async () => {
    if (!confirm('Effacer définitivement vos données de santé ? Votre coach ne pourra plus les consulter.')) return;
    try {
      const { data } = await clientsApi.withdrawConsent();
      setProfile(data);
      toast.success('Données de santé effacées');
    } catch {
      toast.error("L'effacement a échoué, réessayez");
    }
  };

  if (loading) return <Spinner />;

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-12 h-12 bg-gold-500/20 rounded-full flex items-center justify-center">
          <User className="w-6 h-6 text-gold-500" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Bonjour {user?.name}</h1>
          <p className="text-gray-400 text-sm">Votre espace de suivi</p>
        </div>
      </div>

      {/* No profile yet */}
      {!profile && (
        <div className="card border-gold-500/40 mb-8 text-center py-10">
          <Dumbbell className="w-12 h-12 text-gold-500 mx-auto mb-4" aria-hidden="true" />
          <h2 className="text-xl font-bold text-white mb-2">Complétez votre profil</h2>
          <p className="text-gray-400 mb-6">Ouvrez le lien transmis par votre coach pour remplir votre demande.</p>
          <p className="text-gold-400 text-sm">Exemple : <span className="font-mono bg-navy-700 px-2 py-1 rounded">{window.location.host}/apply/jade-fit</span></p>
        </div>
      )}

      {/* Programs */}
      {programs.length > 0 && (
        <section className="mb-8">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-gold-500" aria-hidden="true" /> Mes programmes
          </h2>
          <div className="grid gap-4">
            {programs.map((prog) => (
              <Link to={`/client/program/${prog.id}`} key={prog.id} className="card-hover">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-white">Programme de {prog.coach?.publicProfileName || prog.coach?.name}</p>
                    <p className="text-gray-400 text-sm">{prog.duration} · {prog.days?.length} jours{prog.version > 1 && ` · Version ${prog.version}`}</p>
                    {prog.pendingChange && <p className="text-yellow-400 text-sm mt-1">Modification demandée</p>}
                  </div>
                  <span className="badge-gold">Ouvrir</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Requests */}
      <section>
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <Clock className="w-5 h-5 text-gold-500" aria-hidden="true" /> Mes demandes
        </h2>
        {requests.length === 0 ? (
          <div className="card text-center text-gray-400 py-8">Aucune demande pour le moment.</div>
        ) : (
          <div className="grid gap-3">
            {requests.map((r) => (
              <div key={r.id} className="card flex items-center justify-between">
                <div>
                  <p className="font-medium text-white">Coach : {r.coach?.publicProfileName || r.coach?.name}</p>
                  <p className="text-gray-400 text-xs mt-1">{new Date(r.createdAt).toLocaleDateString('fr-FR')}</p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  {statusBadge(r.status)}
                  {r.status === 'pending' && (
                    <p className="text-xs text-gray-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" /> En attente du coach
                    </p>
                  )}
                  {r.status === 'approved' && programs.length === 0 && (
                    <p className="text-xs text-green-400 flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" aria-hidden="true" /> Programme en préparation
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {profile?.healthConsentAt && (
        <section className="card mt-8" aria-labelledby="privacy-title">
          <h2 id="privacy-title" className="text-lg font-semibold text-white mb-2 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-gold-500" aria-hidden="true" /> Mes données de santé
          </h2>
          <p className="text-gray-300 text-sm mb-4">
            Consentement donné le {new Date(profile.healthConsentAt).toLocaleDateString('fr-FR')}. Vous pouvez le
            retirer à tout moment : vos données de santé seront effacées, ici et chez votre coach. Vous gardez votre
            programme, mais votre coach ne pourra plus l'adapter à votre santé.
          </p>
          <button onClick={withdrawConsent} className="btn-outline text-sm">Retirer mon consentement</button>
        </section>
      )}
    </div>
  );
}
