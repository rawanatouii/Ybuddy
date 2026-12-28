import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    // Session expirée : on nettoie et on renvoie vers la connexion avec un message (BUG-07).
    // Un 401 sur /auth/login est un mauvais mot de passe : la page affiche l'erreur elle-même (BUG-08).
    const isLogin = err.config?.url === '/auth/login';
    if (err.response?.status === 401 && !isLogin) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login?expired=1';
    }
    return Promise.reject(err);
  },
);

export default api;

export const authApi = {
  login: (email: string, password: string, applyTo?: string) => api.post('/auth/login', { email, password, applyTo }),
  register: (data: object) => api.post('/auth/register', data),
  verifyEmail: (token: string) => api.post('/auth/verify-email', { token }),
  me: () => api.get('/auth/me'),
};

export const clientsApi = {
  saveProfile: (data: object) => api.post('/clients/profile', data),
  getProfile: () => api.get('/clients/profile'),
  withdrawConsent: () => api.delete('/clients/profile/health'),
  getAll: () => api.get('/clients'),
  getById: (id: number) => api.get(`/clients/${id}`),
};

export const coachesApi = {
  getAll: () => api.get('/coaches'),
  getBySlug: (slug: string) => api.get(`/coaches/slug/${slug}`),
};

export const requestsApi = {
  create: (coachSlug: string) => api.post(`/requests/${coachSlug}`),
  getCoachRequests: () => api.get('/requests/coach/mine'),
  getClientRequests: () => api.get('/requests/client/mine'),
  updateStatus: (id: number, status: string) => api.patch(`/requests/${id}/status`, { status }),
};

export const exercisesApi = {
  getAll: (muscleGroup?: string) => api.get('/exercises', { params: muscleGroup ? { muscleGroup } : {} }),
  create: (data: object) => api.post('/exercises', data),
  update: (id: number, data: object) => api.put(`/exercises/${id}`, data),
  delete: (id: number) => api.delete(`/exercises/${id}`),
};

export const programsApi = {
  create: (data: object) => api.post('/programs', data),
  getCoachPrograms: () => api.get('/programs/coach/mine'),
  getClientPrograms: () => api.get('/programs/client/mine'),
  getById: (id: number) => api.get(`/programs/${id}`),
  send: (id: number) => api.post(`/programs/${id}/send`),
  revise: (id: number) => api.post(`/programs/${id}/revise`),
  requestChange: (id: number, data: object) => api.post(`/programs/${id}/change-requests`, data),
  updateExercise: (peId: number, data: object) => api.patch(`/programs/day/exercise/${peId}`, data),
  setDayTitle: (dayId: number, title: string) => api.patch(`/programs/day/${dayId}/title`, { title }),
  addExercise: (dayId: number, data: object) => api.post(`/programs/day/${dayId}/exercises`, data),
  removeExercise: (peId: number) => api.delete(`/programs/day/exercise/${peId}`),
  setDayType: (dayId: number, type: string) => api.patch(`/programs/day/${dayId}/type`, { type }),
};

export const adminApi = {
  getStats: () => api.get('/admin/stats'),
  getUsers: () => api.get('/admin/users'),
  deleteUser: (id: number) => api.delete(`/admin/users/${id}`),
};
