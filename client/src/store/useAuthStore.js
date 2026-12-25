import { create } from 'zustand';
import api from '../services/api';

const storedUser = (() => {
  try {
    return JSON.parse(localStorage.getItem('krikbuzz_user') || 'null');
  } catch {
    return null;
  }
})();

export const useAuthStore = create((set) => ({
  user: storedUser,
  token: localStorage.getItem('krikbuzz_token') || null,
  loading: false,
  error: null,

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const { data } = await api.post('/auth/login', { email, password });
      localStorage.setItem('krikbuzz_token', data.token);
      localStorage.setItem('krikbuzz_user', JSON.stringify(data.user));
      set({ user: data.user, token: data.token, loading: false });
      return true;
    } catch (err) {
      set({
        error: err.response?.data?.error || 'Login failed',
        loading: false,
      });
      return false;
    }
  },

  signup: async (name, email, password) => {
    set({ loading: true, error: null });
    try {
      const { data } = await api.post('/auth/signup', { name, email, password });
      localStorage.setItem('krikbuzz_token', data.token);
      localStorage.setItem('krikbuzz_user', JSON.stringify(data.user));
      set({ user: data.user, token: data.token, loading: false });
      return true;
    } catch (err) {
      set({
        error: err.response?.data?.error || 'Signup failed',
        loading: false,
      });
      return false;
    }
  },

  logout: () => {
    localStorage.removeItem('krikbuzz_token');
    localStorage.removeItem('krikbuzz_user');
    set({ user: null, token: null, error: null });
  },

  clearError: () => set({ error: null }),
}));
