import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ROLE_LABELS } from '../labels';
import { LogOut, Dumbbell, User, LayoutDashboard, Shield } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const dashboardPath =
    user?.role === 'ADMIN' ? '/admin' : user?.role === 'COACH' ? '/coach' : '/client';

  return (
    <nav aria-label="Navigation principale" className="bg-navy-800 border-b border-navy-700 px-4 sm:px-6 py-4 flex flex-wrap gap-3 items-center justify-between sticky top-0 z-50">
      <Link to="/" className="flex items-center gap-2" aria-label="Ybuddy, accueil">
        <Dumbbell className="text-gold-500 w-7 h-7" aria-hidden="true" />
        <span className="font-display text-2xl font-bold text-white tracking-wider">
          Y<span className="text-gold-500">buddy</span>
        </span>
      </Link>

      {user && (
        <div className="flex flex-wrap items-center gap-4">
          <Link to={dashboardPath} className="flex items-center gap-1.5 text-gray-300 hover:text-gold-400 transition-colors text-sm">
            <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
            Mon espace
          </Link>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-navy-700 rounded-lg">
            {user.role === 'ADMIN' ? <Shield className="w-4 h-4 text-gold-500" aria-hidden="true" /> : <User className="w-4 h-4 text-gold-500" aria-hidden="true" />}
            <span className="text-sm text-gray-300">{user.name || user.email}</span>
            <span className="badge-gold text-xs">{ROLE_LABELS[user.role]}</span>
          </div>
          <button onClick={handleLogout} className="flex items-center gap-1.5 text-gray-400 hover:text-red-300 transition-colors text-sm">
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Se déconnecter
          </button>
        </div>
      )}
    </nav>
  );
}
