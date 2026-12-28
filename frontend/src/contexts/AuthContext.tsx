import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { authApi } from '../services/api';

interface User {
  id: number;
  email: string;
  role: 'ADMIN' | 'COACH' | 'CLIENT';
  name?: string;
  slug?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string, applyTo?: string) => Promise<void>;
  /** Renvoie true si le compte doit d'abord être confirmé par e-mail. */
  register: (data: object) => Promise<boolean>;
  verifyEmail: (token: string) => Promise<void>;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser && token) {
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);
  }, [token]);

  const openSession = (data: { access_token: string; user: User }) => {
    localStorage.setItem('token', data.access_token);
    localStorage.setItem('user', JSON.stringify(data.user));
    setToken(data.access_token);
    setUser(data.user);
  };

  const login = async (email: string, password: string, applyTo?: string) => {
    const { data } = await authApi.login(email, password, applyTo);
    openSession(data);
  };

  const register = async (registerData: object) => {
    const { data } = await authApi.register(registerData);
    if (data.verificationRequired) return true;
    openSession(data);
    return false;
  };

  const verifyEmail = async (token: string) => {
    const { data } = await authApi.verifyEmail(token);
    openSession(data);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, verifyEmail, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
