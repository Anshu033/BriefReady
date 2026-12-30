import { create } from 'zustand';
import { api, tokenStore } from '../services/api';
import type { User } from '../services/types';

interface AuthState {
  token: string | null; user: User | null;
  signIn: (mode: 'login' | 'register', data: Record<string, string>) => Promise<void>;
  load: () => Promise<void>; setUser: (u: User) => void; setToken: (t: string) => void;
  signOut: (revoke?: boolean) => Promise<void>;
}
export const useAuth = create<AuthState>((set) => ({
  token: tokenStore.get(), user: null,
  signIn: async (mode, data) => { const { data: r } = await api.post(`/auth/${mode}`, data); tokenStore.set(r.token); set({ token: r.token, user: r.user }); },
  load: async () => { try { set({ user: (await api.get('/auth/me')).data.user }); } catch { set({ token: tokenStore.get() }); } },
  setUser: (user) => set({ user }),
  setToken: (token) => { tokenStore.set(token); set({ token }); },
  signOut: async (revoke = true) => {
    if (revoke) { try { await api.post('/auth/logout'); } catch { /* sign out locally anyway */ } }
    tokenStore.set(null); set({ token: null, user: null });
  },
}));

type Theme = 'dark' | 'light';
const saved = (): Theme => { try { return localStorage.getItem('br_theme') === 'dark' ? 'dark' : 'light'; } catch { return 'light'; } };
const apply = (t: Theme) => document.documentElement.classList.toggle('dark', t === 'dark');
apply(saved());
export const useTheme = create<{ theme: Theme; setTheme: (t: Theme) => void }>((set) => ({
  theme: saved(),
  setTheme: (theme) => { apply(theme); try { localStorage.setItem('br_theme', theme); } catch { /* ignore */ } set({ theme }); },
}));
