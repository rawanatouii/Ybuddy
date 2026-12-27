import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { requestsApi, programsApi } from '../services/api';
import { Link, useNavigate } from 'react-router-dom';
import Spinner from '../components/Spinner';
import { usePageTitle } from '../hooks/usePageTitle';
import { Users, Plus, Check, X, Clock, Calendar, Copy } from 'lucide-react';
import { CHANGE_REASONS } from '../labels';
import toast from 'react-hot-toast';

export default function CoachDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  usePageTitle('Mon espace coach');
  const [requests, setRequests] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState<number | null>(null);

  const load = () => Promise.all([
    requestsApi.getCoachRequests().then((r) => setRequests(r.data)),
    programsApi.getCoachPrograms().then((r) => setPrograms(r.data)),
  ]).finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const handleStatus = async (id: number, status: string) => {
    try {
      await requestsApi.updateStatus(id, status);
      toast.success(status === 'approved' ? 'Demande acceptée' : 'Demande refusée');
      load();
    } catch {
      toast.error('La réponse n\'a pas été enregistrée');
    }
  };

  const createProgram = async (clientId: number) => {
    setCreating(clientId);
    try {
      const { data } = await programsApi.create({ clientId, duration: '4 semaines', days: 7 });
      toast.success('Programme créé');
      navigate(`/coach/program/${data.id}`);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Création impossible, réessayez');
    } finally {
      setCreating(null);
    }
  };

  const reviseProgram = async (programId: number) => {
    try {
      const { data } = await programsApi.revise(programId);
      navigate(`/coach/program/${data.id}`);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Modification impossible, réessayez');
    }
  };

  const copyLink = () => {
    const url = `${window.location.origin}/apply/${user?.slug}`;
    navigator.clipboard.writeText(url).then(
      () => toast.success('Lien copié'),
      () => toast.error('Copie impossible, sélectionnez le lien à la main'),
    );
  };

  if (loading) return <Spinner />;

  const pendingRequests = requests.filter((r) => r.status === 'pending');
  // Un programme et la nouvelle version en préparation comptent pour un seul
  const programCount = programs.filter((p) => !programs.some((next) => next.previousId === p.id)).length;
  const approvedRequests = requests.filter((r) => r.status === 'approved');

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <div className="flex flex-wrap gap-4 items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Mon espace coach</h1>
          <p className="text-gray-400 text-sm mt-1">Bonjour {user?.name || user?.email}</p>
        </div>
        {user?.slug && (
          <button onClick={copyLink} className="flex items-center gap-2 btn-outline text-sm">
            <Copy className="w-4 h-4" aria-hidden="true" />
            Copier mon lien
          </button>
        )}
      </div>

      {user?.slug && (
        <div className="card border-gold-500/30 mb-6">
          <p className="text-sm text-gray-400 mb-1">Votre lien à partager avec vos futurs clients :</p>
          <p className="text-gold-400 font-mono text-sm break-all">{window.location.origin}/apply/{user.slug}</p>
        </div>
      )}

      {/* Stats */}
      <div className="grid sm:grid-cols-3 gap-4 mb-8">
        {[
          { label: 'En attente', value: pendingRequests.length, icon: Clock, color: 'text-yellow-400' },
          { label: 'Clients', value: approvedRequests.length, icon: Users, color: 'text-green-400' },
          { label: 'Programmes', value: programCount, icon: Calendar, color: 'text-gold-400' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card text-center">
            <Icon className={`w-6 h-6 ${color} mx-auto mb-2`} aria-hidden="true" />
            <p className="text-3xl font-bold text-white">{value}</p>
            <p className="text-gray-400 text-sm">{label}</p>
          </div>
        ))}
      </div>

      {/* Pending requests */}
      {pendingRequests.length > 0 && (
        <section className="mb-8">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-yellow-400" aria-hidden="true" /> Nouvelles demandes
          </h2>
          <div className="space-y-3">
            {pendingRequests.map((r) => (
              <div key={r.id} className="card border-yellow-500/20">
                <div className="flex flex-wrap gap-4 items-start justify-between">
                  <div>
                    <p className="font-semibold text-white">{r.client?.name}</p>
                    <p className="text-gray-400 text-sm">{r.client?.contactEmail}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {r.client?.goal && <span className="badge-gold">{r.client.goal}</span>}
                      {r.client?.activityLevel && <span className="badge-gray">{r.client.activityLevel}</span>}
                      {r.client?.workoutFrequency && <span className="badge-gray">{r.client.workoutFrequency} fois par semaine</span>}
                    </div>
                    <div className="mt-1 text-xs text-gray-400">
                      {r.client?.height && `${r.client.height}cm`} {r.client?.weight && `· ${r.client.weight}kg`}
                      {r.client?.diet && ` · ${r.client.diet}`}
                    </div>
                    <p className="mt-1 text-xs text-gray-300">
                      Santé : {r.client?.diseases || 'non renseigné'} · Blessure : {r.client?.injuries || 'non renseigné'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleStatus(r.id, 'approved')} className="flex items-center gap-1 bg-green-500/20 hover:bg-green-500/40 text-green-400 px-3 py-1.5 rounded-lg text-sm transition-all">
                      <Check className="w-4 h-4" aria-hidden="true" /> Accepter
                    </button>
                    <button onClick={() => handleStatus(r.id, 'rejected')} className="flex items-center gap-1 bg-red-500/20 hover:bg-red-500/40 text-red-400 px-3 py-1.5 rounded-lg text-sm transition-all">
                      <X className="w-4 h-4" aria-hidden="true" /> Refuser
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Approved clients / programs */}
      <section>
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <Users className="w-5 h-5 text-gold-500" aria-hidden="true" /> Mes clients
        </h2>
        {approvedRequests.length === 0 ? (
          <div className="card text-center text-gray-400 py-8">Aucun client pour le moment. Partagez votre lien pour commencer.</div>
        ) : (
          <div className="space-y-3">
            {approvedRequests.map((r) => {
              const clientProgram = programs.find((p) => p.client?.id === r.client?.id);
              return (
                <div key={r.id} className="card">
                  <div className="flex flex-wrap gap-4 items-center justify-between">
                    <div>
                      <p className="font-semibold text-white">{r.client?.name}</p>
                      <p className="text-gray-400 text-sm">{r.client?.goal} · {r.client?.workoutFrequency} fois par semaine</p>
                      {clientProgram?.pendingChange && (
                        <p className="text-yellow-400 text-sm mt-1">Modification demandée : {CHANGE_REASONS[clientProgram.pendingChange.reason]}</p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {clientProgram ? (
                        <Link to={`/coach/program/${clientProgram.id}`} className="btn-outline text-sm">
                          {clientProgram.sent ? 'Voir le programme' : 'Continuer le programme'}
                        </Link>
                      ) : null}
                      {clientProgram?.sent && (
                        <button onClick={() => reviseProgram(clientProgram.id)} className="btn-outline text-sm">Modifier le programme</button>
                      )}
                      {(!clientProgram || clientProgram.sent) && (
                        <button
                          onClick={() => createProgram(r.client.id)}
                          disabled={creating === r.client.id}
                          className="btn-gold text-sm flex items-center gap-1"
                        >
                          {creating === r.client.id ? <div className="w-4 h-4 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" /> : <><Plus className="w-4 h-4" aria-hidden="true" /> {clientProgram ? 'Nouveau programme' : 'Créer un programme'}</>}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
