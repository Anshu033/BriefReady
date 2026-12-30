import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api, errorText } from '../services/api';

export function useFetch<T>(url: string) {
  const [state, setState] = useState<{ url: string; data: T | null; error: string }>({ url, data: null, error: '' });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    api.get<T>(url, { signal: ctrl.signal })
      .then((r) => setState({ url, data: r.data, error: '' }))
      .catch((e) => { if (!ctrl.signal.aborted) setState((s) => ({ url, data: s.url === url ? s.data : null, error: errorText(e) })); });
    return () => ctrl.abort();
  }, [url, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const current = state.url === url;
  return { data: current ? state.data : null, error: current ? state.error : '', reload };
}

/** Seconds since `active` became true, for long-running work. */
export function useElapsed(active: boolean) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!active) return setSeconds(0);
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [active]);
  return seconds;
}

/** Runs a write, shows the outcome, and reports whether it succeeded. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (fn: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    try { await fn(); if (success) toast.success(success); return true; }
    catch (e) { toast.error(errorText(e)); return false; }
    finally { setBusy(false); }
  }, []);
  return { busy, run };
}
