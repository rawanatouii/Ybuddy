import { useState } from 'react';
import { MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';
import { programsApi } from '../services/api';
import { CHANGE_REASONS } from '../labels';
import { SelectField, TextAreaField } from './Field';

/** Demande en attente, telle que le client l'a écrite. */
export function ChangeRequestSummary({ change, title }: { change: any; title: string }) {
  return (
    <section className="card border-yellow-500/40 mb-6" aria-label={title}>
      <h2 className="font-semibold text-white flex items-center gap-2 mb-2">
        <MessageSquare className="w-5 h-5 text-yellow-400" aria-hidden="true" /> {title}
      </h2>
      <p className="text-sm text-yellow-400">
        {CHANGE_REASONS[change.reason]} · {change.dayNumber ? `Jour ${change.dayNumber}` : 'Tout le programme'} ·{' '}
        {new Date(change.createdAt).toLocaleDateString('fr-FR')}
      </p>
      <p className="text-sm text-gray-200 mt-2 whitespace-pre-wrap break-words">{change.message}</p>
    </section>
  );
}

/** Formulaire du client pour demander une modification à son coach. */
export function ChangeRequestForm({ program, onSent }: { program: any; onSent: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(Object.keys(CHANGE_REASONS)[0]);
  const [day, setDay] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      await programsApi.requestChange(program.id, { reason, message, dayNumber: day ? Number(day) : undefined });
      toast.success('Demande envoyée à votre coach');
      await onSent();
    } catch (err: any) {
      setError([].concat(err.response?.data?.message || "La demande n'a pas été envoyée, réessayez").join('. '));
    } finally {
      setSending(false);
    }
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-outline text-sm mb-6 flex items-center gap-2">
        <MessageSquare className="w-4 h-4" aria-hidden="true" /> Demander une modification
      </button>
    );
  }

  const days = [...program.days].sort((a: any, b: any) => a.dayNumber - b.dayNumber);
  return (
    <form onSubmit={submit} className="card mb-6 space-y-4" aria-label="Demande de modification">
      <h2 className="font-semibold text-white">Demander une modification</h2>
      {error && <p role="alert" className="text-red-300 text-sm">{error}</p>}
      <div className="grid sm:grid-cols-2 gap-4">
        <SelectField id="change-reason" label="Motif" value={reason} onChange={(e) => setReason(e.target.value)}>
          {Object.entries(CHANGE_REASONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </SelectField>
        <SelectField id="change-day" label="Jour concerné" value={day} onChange={(e) => setDay(e.target.value)}>
          <option value="">Tout le programme</option>
          {days.map((d: any) => (
            <option key={d.id} value={d.dayNumber}>Jour {d.dayNumber}{d.title ? ` : ${d.title}` : ''}</option>
          ))}
        </SelectField>
      </div>
      <TextAreaField
        id="change-message" label="Votre demande" rows={4} required minLength={10} maxLength={1000}
        value={message} onChange={(e) => setMessage(e.target.value)}
        hint="Lue uniquement par votre coach. Votre programme actuel reste disponible en attendant."
      />
      <div className="flex gap-3">
        <button type="submit" disabled={sending} aria-busy={sending} className="btn-gold text-sm">
          {sending ? 'Envoi en cours' : 'Envoyer la demande'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-outline text-sm">Annuler</button>
      </div>
    </form>
  );
}
