import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle, XCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import Spinner from '../components/Spinner';
import { usePageTitle } from '../hooks/usePageTitle';
import toast from 'react-hot-toast';
import { coachOf } from '../safeRedirect';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const { verifyEmail } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [error, setError] = useState('');
  const sent = useRef(false);
  const applyPage = `/apply/${params.get('coach')}`;

  usePageTitle('Confirmation de votre adresse');

  useEffect(() => {
    // Le lien est à usage unique : un seul appel, même en mode strict de React
    if (sent.current) return;
    sent.current = true;
    verifyEmail(params.get('token') || '')
      .then(() => {
        if (coachOf(applyPage)) {
          toast.success('Adresse confirmée');
          navigate(applyPage, { replace: true });
        } else {
          setStatus('success');
        }
      })
      .catch((err) => {
        const message = err.response?.data?.message;
        setError(Array.isArray(message) ? message.join('. ') : message || 'Confirmation impossible, réessayez plus tard.');
        setStatus('error');
      });
  }, []);

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-navy-950 flex items-center justify-center p-6">
      <div className="card text-center max-w-md w-full">
        {status === 'loading' && (
          <>
            <h1 className="text-xl font-bold text-white">Confirmation en cours</h1>
            <Spinner />
          </>
        )}
        {status === 'success' && (
          <div role="status">
            <CheckCircle className="w-14 h-14 text-green-400 mx-auto mb-4" aria-hidden="true" />
            <h1 className="text-2xl font-bold text-white mb-3">Adresse confirmée</h1>
            <p className="text-gray-300 mb-6">Votre compte est actif.</p>
            <button onClick={() => navigate('/')} className="btn-gold">Continuer</button>
          </div>
        )}
        {status === 'error' && (
          <div role="alert">
            <XCircle className="w-14 h-14 text-red-400 mx-auto mb-4" aria-hidden="true" />
            <h1 className="text-2xl font-bold text-white mb-3">Lien non valable</h1>
            <p className="text-gray-300 mb-6">{error}</p>
            <Link to={coachOf(applyPage) ? `/login?redirect=${encodeURIComponent(applyPage)}` : '/login'} className="btn-outline inline-block">Se connecter</Link>
          </div>
        )}
      </div>
    </main>
  );
}
