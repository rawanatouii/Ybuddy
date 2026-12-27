import { useEffect, useState } from 'react';
import { HeartPulse, User } from 'lucide-react';
import { clientsApi } from '../services/api';

const isFilled = (value?: string) => !!value && value !== 'Aucune';

/** Fiche du client, visible du coach pendant qu'il compose le programme. L'API vérifie que le client est bien le sien. */
export default function ClientPanel({ clientId }: { clientId: number }) {
  const [client, setClient] = useState<any>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    clientsApi.getById(clientId).then((r) => setClient(r.data)).catch(() => setFailed(true));
  }, [clientId]);

  if (failed) return <p role="alert" className="card text-yellow-400 mb-6">La fiche du client n'a pas pu être chargée.</p>;
  if (!client) return <p className="card text-gray-400 mb-6">Chargement de la fiche du client</p>;

  const facts: [string, string | null][] = [
    ['Objectif', client.goal],
    ['Fréquence', client.workoutFrequency && `${client.workoutFrequency} fois par semaine`],
    ['Âge', client.age && `${client.age} ans`],
    ['Taille', client.height && `${client.height} cm`],
    ['Poids', client.weight && `${client.weight} kg`],
    ['Activité', client.activityLevel],
    ['Alimentation', client.diet],
    ['Profession', client.work],
  ];

  return (
    <section className="card mb-6" aria-labelledby="client-panel-title">
      <h2 id="client-panel-title" className="font-semibold text-white mb-4 flex items-center gap-2">
        <User className="w-5 h-5 text-gold-500" aria-hidden="true" /> {client.name}
      </h2>
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-3 text-sm">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-gray-400">{label}</dt>
            <dd className="text-white break-words">{value || 'Non renseigné'}</dd>
          </div>
        ))}
      </dl>
      <div className="border-t border-navy-700 mt-4 pt-4 text-sm">
        {client.healthConsentAt ? (
          <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
            {([['Problème de santé', client.diseases], ['Blessure', client.injuries]] as const).map(([label, value]) => (
              <div key={label}>
                <dt className="text-gray-400 flex items-center gap-1">
                  <HeartPulse className="w-4 h-4" aria-hidden="true" /> {label}
                </dt>
                <dd className={`break-words ${isFilled(value) ? 'text-yellow-400 font-semibold' : 'text-white'}`}>
                  {value || 'Non renseigné'}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-yellow-400">Ce client a retiré son consentement : ses données de santé ont été effacées.</p>
        )}
      </div>
    </section>
  );
}
