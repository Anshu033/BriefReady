import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { toast } from 'sonner';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 180_000 });

export const tokenStore = {
  get: () => { try { return localStorage.getItem('br_token'); } catch { return null; } },
  set: (t: string | null) => { try { if (t) localStorage.setItem('br_token', t); else localStorage.removeItem('br_token'); } catch { /* private mode */ } },
};

// Free hosting sleeps when idle, so the first request can take close to a minute. Tell the user.
type Timed = InternalAxiosRequestConfig & { slow?: ReturnType<typeof setTimeout> };
let slowCount = 0;
const settle = (c?: Timed) => {
  if (!c?.slow) return;
  clearTimeout(c.slow); c.slow = undefined;
  if (--slowCount === 0) toast.dismiss('waking');
};
api.interceptors.request.use((c: Timed) => {
  if (!c.url?.startsWith('/analysis')) {
    settle(c);
    slowCount++;
    c.slow = setTimeout(() => toast.loading('Waking up the server. This can take up to a minute.', { id: 'waking' }), 5000);
  }
  return c;
});
api.interceptors.response.use(
  (r) => { settle(r.config); return r; },
  (e: AxiosError) => { settle(e.config as Timed | undefined); return Promise.reject(e); },
);
api.interceptors.request.use((c) => { const t = tokenStore.get(); if (t) c.headers.Authorization = `Bearer ${t}`; return c; });
api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as (typeof error.config & { retries?: number }) | undefined;
  const transient = !error.response || [502, 503, 504].includes(error.response.status);
  // Only reads are retried, so a write is never sent twice.
  if (config && config.method === 'get' && transient && (config.retries ?? 0) < 2) {
    config.retries = (config.retries ?? 0) + 1;
    await new Promise((r) => setTimeout(r, 500 * config.retries!));
    return api(config);
  }
  if (error.response?.status === 401 && !config?.url?.startsWith('/auth/login')) {
    tokenStore.set(null);
    if (!['/login', '/register', '/'].includes(window.location.pathname)) window.location.assign('/login');
  }
  return Promise.reject(error);
});

export const errorText = (e: unknown) => axios.isAxiosError(e) ? (e.response?.data as { error?: string })?.error ?? 'Cannot reach the server. Check your connection and try again.' : 'Something went wrong';
